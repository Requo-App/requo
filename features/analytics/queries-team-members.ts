/** Team analytics member-activity sources: member rows, inquiry views, quote activity, follow-ups completed. */
/**
 * Team tab: member rows, inquiry views, quote activity, workload, SLA, cohorts, benchmarks, activity series.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { eq, sql } from "drizzle-orm";

import { db, executeRows } from "@/lib/db/client";
import {
  activityLogs,
  businessMembers,
  inquiries,
  quotes,
  user,
} from "@/lib/db/schema";
import type {
  TeamMemberRole,
  TeamMemberRow,
} from "@/features/analytics/types";

import { num, numOrNull } from "./queries-shared";

export async function getTeamMemberRows(businessId: string): Promise<TeamMemberRow[]> {
  const rows = await db
    .select({
      userId: businessMembers.userId,
      name: user.name,
      email: user.email,
      role: businessMembers.role,
    })
    .from(businessMembers)
    .innerJoin(user, eq(user.id, businessMembers.userId))
    .where(eq(businessMembers.businessId, businessId));

  return rows
    .map((row) => ({
      userId: row.userId,
      name: row.name || row.email,
      email: row.email,
      role: row.role as TeamMemberRole,
      inquiriesViewed: 0,
      quotesSent: 0,
      valueWonInCents: 0,
      followUpsCompleted: 0,
      winRate: null,
      averageResponseHours: null,
      slaBreaches: 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getTeamInquiryViews(
  businessId: string,
  since: Date,
  until: Date,
): Promise<
  Array<{
    userId: string;
    viewed: number;
    averageHours: number | null;
    breaches: number;
  }>
> {
  const rows = await executeRows<{
    user_id: string;
    viewed: string | number;
    avg_hours: string | number | null;
    breaches: string | number;
  }>(sql`
    select
      ${inquiries.firstViewedBy} as user_id,
      count(*)::int as viewed,
      avg(extract(epoch from (${inquiries.firstViewedAt} - ${inquiries.submittedAt})) / 3600)
        as avg_hours,
      count(*) filter (
        where ${inquiries.firstViewedAt} > ${inquiries.submittedAt} + interval '24 hours'
      )::int as breaches
    from ${inquiries}
    where ${inquiries.businessId} = ${businessId}
      and ${inquiries.deletedAt} is null
      and ${inquiries.firstViewedBy} is not null
      and ${inquiries.firstViewedAt} >= ${since.toISOString()}
      and ${inquiries.firstViewedAt} < ${until.toISOString()}
    group by ${inquiries.firstViewedBy}
  `);

  return rows.map((row) => ({
    userId: row.user_id,
    viewed: num(row.viewed),
    averageHours: numOrNull(row.avg_hours),
    breaches: num(row.breaches),
  }));
}

export async function getTeamQuoteActivity(
  businessId: string,
  since: Date,
  until: Date,
): Promise<
  Array<{
    userId: string;
    sent: number;
    accepted: number;
    decided: number;
    valueWonInCents: number;
  }>
> {
  const rows = await executeRows<{
    user_id: string;
    sent: string | number;
    accepted: string | number;
    decided: string | number;
    value: string | number;
  }>(sql`
    with attributed as (
      select
        ${activityLogs.quoteId} as quote_id,
        (array_agg(
          ${activityLogs.actorUserId}
          order by ${activityLogs.createdAt} asc, ${activityLogs.id} asc
        ))[1] as user_id
      from ${activityLogs}
      where ${activityLogs.businessId} = ${businessId}
        and ${activityLogs.type} = 'quote.sent'
        and ${activityLogs.quoteId} is not null
        and ${activityLogs.actorUserId} is not null
      group by ${activityLogs.quoteId}
    )
    select
      attributed.user_id as user_id,
      count(*) filter (
        where ${quotes.sentAt} >= ${since.toISOString()}
          and ${quotes.sentAt} < ${until.toISOString()}
      )::int as sent,
      count(*) filter (
        where ${quotes.sentAt} >= ${since.toISOString()}
          and ${quotes.sentAt} < ${until.toISOString()}
          and ${quotes.status} = 'accepted'
      )::int as accepted,
      count(*) filter (
        where ${quotes.sentAt} >= ${since.toISOString()}
          and ${quotes.sentAt} < ${until.toISOString()}
          and ${quotes.status} in ('accepted', 'rejected', 'expired')
      )::int as decided,
      coalesce(
        sum(${quotes.totalInCents}) filter (
          where ${quotes.status} = 'accepted'
            and ${quotes.acceptedAt} >= ${since.toISOString()}
            and ${quotes.acceptedAt} < ${until.toISOString()}
        ),
        0
      )::bigint as value
    from ${quotes}
    inner join attributed on attributed.quote_id = ${quotes.id}
    where ${quotes.businessId} = ${businessId}
      and ${quotes.deletedAt} is null
    group by attributed.user_id
  `);

  return rows.map((row) => ({
    userId: row.user_id,
    sent: num(row.sent),
    accepted: num(row.accepted),
    decided: num(row.decided),
    valueWonInCents: num(row.value),
  }));
}

export async function getTeamFollowUpsCompleted(
  businessId: string,
  since: Date,
  until: Date,
): Promise<Array<{ userId: string; completed: number }>> {
  const rows = await executeRows<{ user_id: string; completed: string | number }>(sql`
    select
      ${activityLogs.actorUserId} as user_id,
      count(*)::int as completed
    from ${activityLogs}
    where ${activityLogs.businessId} = ${businessId}
      and ${activityLogs.type} = 'follow_up.completed'
      and ${activityLogs.actorUserId} is not null
      and ${activityLogs.createdAt} >= ${since.toISOString()}
      and ${activityLogs.createdAt} < ${until.toISOString()}
    group by ${activityLogs.actorUserId}
  `);

  return rows.map((row) => ({ userId: row.user_id, completed: num(row.completed) }));
}
