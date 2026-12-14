/** Team analytics workload and response-SLA row queries. */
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
  followUps,
  inquiries,
} from "@/lib/db/schema";
import type {
  TeamData,
} from "@/features/analytics/types";

import { num, numOrNull } from "./queries-shared";

export async function getTeamWorkload(businessId: string): Promise<TeamData["workload"]> {
  const [inquiryRow] = await executeRows<{
    open: string | number;
    unviewed: string | number;
    oldest_unviewed_hours: string | number | null;
  }>(sql`
    select
      count(*) filter (
        where ${inquiries.status} not in ('won', 'lost', 'archived')
      )::int as open,
      count(*) filter (
        where ${inquiries.status} not in ('won', 'lost', 'archived')
          and ${inquiries.firstViewedAt} is null
      )::int as unviewed,
      max(extract(epoch from (now() - ${inquiries.submittedAt})) / 3600) filter (
        where ${inquiries.status} not in ('won', 'lost', 'archived')
          and ${inquiries.firstViewedAt} is null
      ) as oldest_unviewed_hours
    from ${inquiries}
    where ${inquiries.businessId} = ${businessId}
      and ${inquiries.deletedAt} is null
      and ${inquiries.archivedAt} is null
  `);

  const [followUpRow] = await executeRows<{ pending: string | number }>(sql`
    select count(*) filter (where ${followUps.status} = 'pending')::int as pending
    from ${followUps}
    where ${followUps.businessId} = ${businessId}
      and ${followUps.deletedAt} is null
  `);

  const oldest = numOrNull(inquiryRow?.oldest_unviewed_hours);
  return {
    openInquiries: num(inquiryRow?.open),
    unviewedInquiries: num(inquiryRow?.unviewed),
    oldestUnviewedHours:
      num(inquiryRow?.unviewed) > 0 && oldest !== null && oldest > 0 ? oldest : null,
    pendingFollowUps: num(followUpRow?.pending),
  };
}

export async function getTeamSlaRows(
  businessId: string,
  since: Date,
  until: Date,
): Promise<{
  breached: number;
  submitted: number;
  byMember: Array<{ userId: string | null; count: number }>;
}> {
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();

  const [summaryRows, memberRows] = await Promise.all([
    executeRows<{ submitted: string | number; breached: string | number }>(sql`
      select
        count(*)::int as submitted,
        count(*) filter (
          where (
            ${inquiries.firstViewedAt} is null
            and ${inquiries.submittedAt} <= now() - interval '24 hours'
          )
          or ${inquiries.firstViewedAt} > ${inquiries.submittedAt} + interval '24 hours'
        )::int as breached
      from ${inquiries}
      where ${inquiries.businessId} = ${businessId}
        and ${inquiries.deletedAt} is null
        and ${inquiries.submittedAt} >= ${sinceIso}
        and ${inquiries.submittedAt} < ${untilIso}
    `),
    executeRows<{ user_id: string | null; count: string | number }>(sql`
      select
        ${inquiries.firstViewedBy} as user_id,
        count(*)::int as count
      from ${inquiries}
      where ${inquiries.businessId} = ${businessId}
        and ${inquiries.deletedAt} is null
        and ${inquiries.submittedAt} >= ${sinceIso}
        and ${inquiries.submittedAt} < ${untilIso}
        and (
          ${inquiries.firstViewedAt} > ${inquiries.submittedAt} + interval '24 hours'
          or (
            ${inquiries.firstViewedAt} is null
            and ${inquiries.submittedAt} <= now() - interval '24 hours'
          )
        )
      group by ${inquiries.firstViewedBy}
    `),
  ]);

  return {
    submitted: num(summaryRows[0]?.submitted),
    breached: num(summaryRows[0]?.breached),
    byMember: memberRows.map((row) => ({
      userId: row.user_id,
      count: num(row.count),
    })),
  };
}
