/** Team analytics cohorts, own-size benchmarks, and activity series. */
/**
 * Team tab: member rows, inquiry views, quote activity, workload, SLA, cohorts, benchmarks, activity series.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { sql } from "drizzle-orm";

import { executeRows } from "@/lib/db/client";
import {
  activityLogs,
  inquiries,
  quotes,
} from "@/lib/db/schema";
import type {
  AnalyticsCohortRow,
  TeamData,
  TeamMemberRow,
} from "@/features/analytics/types";

import { num, numOrNull, rate } from "./queries-shared";
import type { MonthBucket } from "./queries-team-shared";

export async function getTeamCohorts(
  businessId: string,
  months: MonthBucket[],
): Promise<AnalyticsCohortRow[]> {
  const monthsStart = months[0]?.start ?? new Date();
  const rows = await executeRows<{
    month_key: string;
    size: string | number;
    quoted: string | number;
    won: string | number;
  }>(sql`
    select
      to_char(date_trunc('month', ${inquiries.submittedAt}), 'YYYY-MM') as month_key,
      count(*)::int as size,
      count(*) filter (where exists (
        select 1 from ${quotes}
        where ${quotes.inquiryId} = ${inquiries.id}
          and ${quotes.deletedAt} is null
          and ${quotes.sentAt} is not null
      ))::int as quoted,
      count(*) filter (where exists (
        select 1 from ${quotes}
        where ${quotes.inquiryId} = ${inquiries.id}
          and ${quotes.deletedAt} is null
          and ${quotes.status} = 'accepted'
      ))::int as won
    from ${inquiries}
    where ${inquiries.businessId} = ${businessId}
      and ${inquiries.deletedAt} is null
      and ${inquiries.submittedAt} >= ${monthsStart.toISOString()}
    group by 1
  `);

  const byMonth = new Map(rows.map((row) => [row.month_key, row]));

  return months.map((month) => {
    const row = byMonth.get(month.key);
    const size = num(row?.size);
    const won = num(row?.won);

    return {
      monthKey: month.key,
      label: month.label,
      size,
      quoted: num(row?.quoted),
      won,
      conversionRate: rate(won, size),
    };
  });
}

export async function getTeamBenchmarkOwn(
  businessId: string,
  since: Date,
  until: Date,
): Promise<{
  formConversionRate: number | null;
  quoteAcceptanceRate: number | null;
  avgResponseHours: number | null;
}> {
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();

  const [row] = await executeRows<{
    inquiries: string | number;
    sent: string | number;
    accepted: string | number;
    avg_hours: string | number | null;
  }>(sql`
    select
      (select count(*) from ${inquiries}
        where ${inquiries.businessId} = ${businessId}
          and ${inquiries.deletedAt} is null
          and ${inquiries.submittedAt} >= ${sinceIso}
          and ${inquiries.submittedAt} < ${untilIso})::int as inquiries,
      (select count(*) from ${quotes}
        where ${quotes.businessId} = ${businessId}
          and ${quotes.deletedAt} is null
          and ${quotes.sentAt} >= ${sinceIso}
          and ${quotes.sentAt} < ${untilIso})::int as sent,
      (select count(*) from ${quotes}
        where ${quotes.businessId} = ${businessId}
          and ${quotes.deletedAt} is null
          and ${quotes.sentAt} >= ${sinceIso}
          and ${quotes.sentAt} < ${untilIso}
          and ${quotes.status} = 'accepted')::int as accepted,
      (select avg(extract(epoch from (quoted.first_quote_at - ${inquiries.submittedAt})) / 3600)
        from ${inquiries}
        inner join (
          select ${quotes.inquiryId} as inquiry_id, min(${quotes.createdAt}) as first_quote_at
          from ${quotes}
          where ${quotes.businessId} = ${businessId}
            and ${quotes.deletedAt} is null
            and ${quotes.inquiryId} is not null
          group by ${quotes.inquiryId}
        ) quoted on quoted.inquiry_id = ${inquiries.id}
        where ${inquiries.businessId} = ${businessId}
          and ${inquiries.submittedAt} >= ${sinceIso}
          and ${inquiries.submittedAt} < ${untilIso}) as avg_hours
  `);

  const inquiriesCount = num(row?.inquiries);
  const sent = num(row?.sent);

  return {
    formConversionRate: inquiriesCount > 0 ? rate(sent, inquiriesCount) : null,
    quoteAcceptanceRate: sent > 0 ? rate(num(row?.accepted), sent) : null,
    avgResponseHours: numOrNull(row?.avg_hours),
  };
}

export async function getTeamActivitySeries(
  businessId: string,
  months: MonthBucket[],
  members: TeamMemberRow[],
): Promise<TeamData["activitySeries"]> {
  const monthsStart = months[0]?.start ?? new Date();

  const rows = await executeRows<{
    month_key: string;
    user_id: string;
    count: string | number;
  }>(sql`
    select
      to_char(date_trunc('month', ${activityLogs.createdAt}), 'YYYY-MM') as month_key,
      ${activityLogs.actorUserId} as user_id,
      count(*)::int as count
    from ${activityLogs}
    where ${activityLogs.businessId} = ${businessId}
      and ${activityLogs.type} in ('quote.sent', 'follow_up.completed')
      and ${activityLogs.actorUserId} is not null
      and ${activityLogs.createdAt} >= ${monthsStart.toISOString()}
    group by 1, 2
  `);

  const countsByMember = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const byMonth = countsByMember.get(row.user_id) ?? new Map<string, number>();
    byMonth.set(row.month_key, num(row.count));
    countsByMember.set(row.user_id, byMonth);
  }

  return {
    bucketLabels: months.map((month) => month.label),
    members: members.map((member) => ({
      userId: member.userId,
      name: member.name,
      counts: months.map(
        (month) => countsByMember.get(member.userId)?.get(month.key) ?? 0,
      ),
    })),
  };
}
