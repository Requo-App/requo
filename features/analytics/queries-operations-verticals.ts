/** Operations tab vertical-workflow section. */
import "server-only";

import { sql } from "drizzle-orm";

import { executeRows } from "@/lib/db/client";
import {
  approvals,
  changeOrders,
  paymentScheduleItems,
  paymentSchedules,
  quoteScopeBlocks,
} from "@/lib/db/schema";
import type {
  VerticalWorkflowData,
} from "@/features/analytics/types";

import { num, numOrNull, rate, toIso, todayStartUtc } from "./queries-shared";

export async function getVerticalWorkflows(
  businessId: string,
  since: Date,
  until: Date,
  readiness: { blocked: number; completed: number },
): Promise<VerticalWorkflowData> {
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();
  const today = toIso(todayStartUtc());

  const [approvalRows, changeOrderRows, scheduleRows, scheduleValueRows, scopeRows] =
    await Promise.all([
      executeRows<{
        requested: string | number;
        approved: string | number;
        changes_requested: string | number;
        expired: string | number;
        avg_hours: string | number | null;
      }>(sql`
        select
          count(*) filter (
            where ${approvals.createdAt} >= ${sinceIso}
              and ${approvals.createdAt} < ${untilIso}
          )::int as requested,
          count(*) filter (
            where ${approvals.state} = 'approved'
              and ${approvals.decidedAt} >= ${sinceIso}
              and ${approvals.decidedAt} < ${untilIso}
          )::int as approved,
          count(*) filter (
            where ${approvals.state} = 'changes_requested'
              and ${approvals.decidedAt} >= ${sinceIso}
              and ${approvals.decidedAt} < ${untilIso}
          )::int as changes_requested,
          count(*) filter (
            where ${approvals.state} = 'expired'
              and ${approvals.decidedAt} >= ${sinceIso}
              and ${approvals.decidedAt} < ${untilIso}
          )::int as expired,
          avg(extract(epoch from (${approvals.decidedAt} - ${approvals.createdAt})) / 3600)
            filter (
              where ${approvals.decidedAt} >= ${sinceIso}
                and ${approvals.decidedAt} < ${untilIso}
            ) as avg_hours
        from ${approvals}
        where ${approvals.businessId} = ${businessId}
      `),
      executeRows<{
        created: string | number;
        approved: string | number;
        rejected: string | number;
        withdrawn: string | number;
        approved_value: string | number;
      }>(sql`
        select
          count(*) filter (
            where ${changeOrders.createdAt} >= ${sinceIso}
              and ${changeOrders.createdAt} < ${untilIso}
          )::int as created,
          count(*) filter (
            where ${changeOrders.state} = 'approved'
              and ${changeOrders.decidedAt} >= ${sinceIso}
              and ${changeOrders.decidedAt} < ${untilIso}
          )::int as approved,
          count(*) filter (
            where ${changeOrders.state} = 'rejected'
              and ${changeOrders.decidedAt} >= ${sinceIso}
              and ${changeOrders.decidedAt} < ${untilIso}
          )::int as rejected,
          count(*) filter (
            where ${changeOrders.state} = 'withdrawn'
              and ${changeOrders.updatedAt} >= ${sinceIso}
              and ${changeOrders.updatedAt} < ${untilIso}
          )::int as withdrawn,
          coalesce(
            sum(${changeOrders.priceDeltaCents}) filter (
              where ${changeOrders.state} = 'approved'
                and ${changeOrders.decidedAt} >= ${sinceIso}
                and ${changeOrders.decidedAt} < ${untilIso}
            ),
            0
          )::bigint as approved_value
        from ${changeOrders}
        where ${changeOrders.businessId} = ${businessId}
      `),
      executeRows<{
        created: string | number;
        accepted: string | number;
      }>(sql`
        select
          count(*) filter (
            where ${paymentSchedules.createdAt} >= ${sinceIso}
              and ${paymentSchedules.createdAt} < ${untilIso}
          )::int as created,
          count(*) filter (
            where ${paymentSchedules.createdAt} >= ${sinceIso}
              and ${paymentSchedules.createdAt} < ${untilIso}
              and ${paymentSchedules.state} = 'accepted'
          )::int as accepted
        from ${paymentSchedules}
        where ${paymentSchedules.businessId} = ${businessId}
      `),
      executeRows<{ value: string | number }>(sql`
        select coalesce(sum(${paymentScheduleItems.computedAmountCents}), 0)::bigint as value
        from ${paymentScheduleItems}
        inner join ${paymentSchedules}
          on ${paymentSchedules.id} = ${paymentScheduleItems.scheduleId}
        where ${paymentScheduleItems.businessId} = ${businessId}
          and ${paymentSchedules.state} = 'accepted'
          and ${paymentScheduleItems.dueDate} >= ${today}
      `),
      executeRows<{
        added: string | number;
        required_missing: string | number;
        waivers: string | number;
      }>(sql`
        select
          count(*) filter (
            where ${quoteScopeBlocks.createdAt} >= ${sinceIso}
              and ${quoteScopeBlocks.createdAt} < ${untilIso}
          )::int as added,
          count(*) filter (
            where ${quoteScopeBlocks.required} = true
              and ${quoteScopeBlocks.state} = 'incomplete'
          )::int as required_missing,
          count(*) filter (
            where ${quoteScopeBlocks.state} = 'waived'
              and ${quoteScopeBlocks.waivedAt} >= ${sinceIso}
              and ${quoteScopeBlocks.waivedAt} < ${untilIso}
          )::int as waivers
        from ${quoteScopeBlocks}
        where ${quoteScopeBlocks.businessId} = ${businessId}
      `),
    ]);

  const approval = approvalRows[0];
  const approved = num(approval?.approved);
  const changesRequested = num(approval?.changes_requested);
  const expired = num(approval?.expired);

  const schedule = scheduleRows[0];
  const schedulesCreated = num(schedule?.created);

  return {
    approvals: {
      requested: num(approval?.requested),
      approved,
      changesRequested,
      expired,
      approvalRate: rate(approved, approved + changesRequested + expired),
      averageDecisionHours: numOrNull(approval?.avg_hours),
    },
    changeOrders: {
      created: num(changeOrderRows[0]?.created),
      approved: num(changeOrderRows[0]?.approved),
      rejected: num(changeOrderRows[0]?.rejected),
      withdrawn: num(changeOrderRows[0]?.withdrawn),
      approvedValueInCents: num(changeOrderRows[0]?.approved_value),
    },
    schedules: {
      created: schedulesCreated,
      accepted: num(schedule?.accepted),
      adoptionRate: rate(num(schedule?.accepted), schedulesCreated),
      upcomingValueInCents: num(scheduleValueRows[0]?.value),
    },
    scope: {
      blocksAdded: num(scopeRows[0]?.added),
      requiredMissing: num(scopeRows[0]?.required_missing),
      waivers: num(scopeRows[0]?.waivers),
      readinessBlocked: readiness.blocked,
      readinessCompleted: readiness.completed,
    },
  };
}
