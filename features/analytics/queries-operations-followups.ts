/** Operations tab follow-up sections: follow-up health and effectiveness. */
import "server-only";

import { sql } from "drizzle-orm";

import { executeRows } from "@/lib/db/client";
import {
  followUps,
  quotes,
} from "@/lib/db/schema";
import type {
  FollowUpEffectivenessData,
  FollowUpCohort,
  FollowUpHealthData,
} from "@/features/analytics/types";

import { num, numOrNull, rate } from "./queries-shared";

export async function getFollowUpHealth(
  businessId: string,
  since: Date,
  until: Date,
): Promise<FollowUpHealthData> {
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();

  const [row] = await executeRows<{
    pending: string | number;
    overdue: string | number;
    completed: string | number;
    skipped: string | number;
    on_time: string | number;
    avg_hours: string | number | null;
  }>(sql`
    select
      count(*) filter (where ${followUps.status} = 'pending')::int as pending,
      count(*) filter (
        where ${followUps.status} = 'pending' and ${followUps.dueAt} < now()
      )::int as overdue,
      count(*) filter (
        where ${followUps.completedAt} >= ${sinceIso}
          and ${followUps.completedAt} < ${untilIso}
      )::int as completed,
      count(*) filter (
        where ${followUps.skippedAt} >= ${sinceIso}
          and ${followUps.skippedAt} < ${untilIso}
      )::int as skipped,
      count(*) filter (
        where ${followUps.completedAt} >= ${sinceIso}
          and ${followUps.completedAt} < ${untilIso}
          and ${followUps.completedAt} <= ${followUps.dueAt}
      )::int as on_time,
      avg(extract(epoch from (${followUps.completedAt} - ${followUps.createdAt})) / 3600)
        filter (
          where ${followUps.completedAt} >= ${sinceIso}
            and ${followUps.completedAt} < ${untilIso}
        ) as avg_hours
    from ${followUps}
    where ${followUps.businessId} = ${businessId}
      and ${followUps.deletedAt} is null
  `);

  const completed = num(row?.completed);
  const skipped = num(row?.skipped);

  return {
    pending: num(row?.pending),
    overdue: num(row?.overdue),
    completed,
    skipped,
    completionRate: rate(completed, completed + skipped),
    onTimeRate: completed > 0 ? rate(num(row?.on_time), completed) : 0,
    averageCompletionHours: numOrNull(row?.avg_hours),
  };
}

export async function getFollowUpEffectiveness(
  businessId: string,
  since: Date,
  until: Date,
): Promise<FollowUpEffectivenessData> {
  const rows = await executeRows<{
    has_follow_up: boolean;
    sent: string | number;
    responded: string | number;
    accepted: string | number;
  }>(sql`
    select
      exists (
        select 1 from ${followUps}
        where ${followUps.deletedAt} is null
          and (
            ${followUps.quoteId} = ${quotes.id}
            or (
              ${followUps.inquiryId} is not null
              and ${followUps.inquiryId} = ${quotes.inquiryId}
            )
          )
      ) as has_follow_up,
      count(*)::int as sent,
      count(*) filter (where ${quotes.customerRespondedAt} is not null)::int as responded,
      count(*) filter (where ${quotes.status} = 'accepted')::int as accepted
    from ${quotes}
    where ${quotes.businessId} = ${businessId}
      and ${quotes.deletedAt} is null
      and ${quotes.sentAt} >= ${since.toISOString()}
      and ${quotes.sentAt} < ${until.toISOString()}
    group by 1
  `);

  const emptyCohort = (): FollowUpCohort => ({
    sent: 0,
    responded: 0,
    responseRate: 0,
    accepted: 0,
    acceptanceRate: 0,
  });
  const withFollowUp = emptyCohort();
  const withoutFollowUp = emptyCohort();

  for (const row of rows) {
    const target = row.has_follow_up ? withFollowUp : withoutFollowUp;
    target.sent = num(row.sent);
    target.responded = num(row.responded);
    target.accepted = num(row.accepted);
    target.responseRate = rate(target.responded, target.sent);
    target.acceptanceRate = rate(target.accepted, target.sent);
  }

  return { withFollowUp, withoutFollowUp };
}
