/**
 * Operations tab: follow-up health/effectiveness, automation health, AI impact, agent funnel, knowledge readiness, email delivery, vertical workflows.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import {
  getBusinessAnalyticsCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import { executeRows } from "@/lib/db/client";
import {
  activityLogs,
  agentSessions,
  approvals,
  businessKnowledgeFiles,
  knowledgeEntries,
  changeOrders,
  paymentScheduleItems,
  paymentSchedules,
  emailOutbox,
  followUps,
  quoteScopeBlocks,
  quotes,
} from "@/lib/db/schema";
import type { PlanTier } from "@/lib/plans/plans";
import { getUsageLimit } from "@/lib/plans/usage-limits";
import {
  getActiveAutoFollowUpCount,
} from "@/lib/plans/usage";
import {
  type AnalyticsWindow,
} from "@/features/analytics/lib/window";
import type {
  AiImpactData,
  AnalyticsRankedItem,
  AgentFunnelData,
  AutomationHealthData,
  EmailDeliveryData,
  FollowUpEffectivenessData,
  FollowUpCohort,
  FollowUpHealthData,
  KnowledgeData,
  OperationsData,
  VerticalWorkflowData,
} from "@/features/analytics/types";

import { num, numOrNull, rate, rankedItem, toIso, todayStartUtc, windowCacheSuffix } from "./queries-shared";
import { getAnalyticsBusinessMetaUncached } from "./queries-meta";

async function getFollowUpHealth(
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

async function getFollowUpEffectiveness(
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

const AUTOMATION_ATTEMPT_BUCKETS = ["0", "1", "2", "3+"] as const;

async function getAutomationHealth(
  businessId: string,
  plan: PlanTier,
  since: Date,
  until: Date,
): Promise<AutomationHealthData> {
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();

  const [activeSequences, attemptRows, stoppedRows, emailRows] = await Promise.all([
    getActiveAutoFollowUpCount(businessId),
    executeRows<{ bucket: string; count: string | number }>(sql`
      select
        case
          when ${quotes.autoFollowUpAttempts} <= 0 then '0'
          when ${quotes.autoFollowUpAttempts} = 1 then '1'
          when ${quotes.autoFollowUpAttempts} = 2 then '2'
          else '3+'
        end as bucket,
        count(*)::int as count
      from ${quotes}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.autoFollowUpEnabled} = true
      group by 1
    `),
    executeRows<{ label: string; count: string | number }>(sql`
      select
        case
          when ${quotes.publicViewedAt} is not null then 'Quote viewed'
          when ${quotes.customerRespondedAt} is not null then 'Customer responded'
          when ${quotes.autoFollowUpAttempts} >= ${quotes.autoFollowUpMaxAttempts}
            then 'Attempts used'
          else 'Stopped manually'
        end as label,
        count(*)::int as count
      from ${quotes}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.autoFollowUpEnabled} = true
        and (
          (
            ${quotes.autoFollowUpStoppedAt} >= ${sinceIso}
            and ${quotes.autoFollowUpStoppedAt} < ${untilIso}
          )
          or (
            ${quotes.autoFollowUpStoppedAt} is null
            and ${quotes.autoFollowUpAttempts} >= ${quotes.autoFollowUpMaxAttempts}
            and ${quotes.autoFollowUpLastSentAt} >= ${sinceIso}
          )
        )
      group by 1
      order by count(*) desc
    `),
    executeRows<{ count: string | number }>(sql`
      select count(*)::int as count
      from ${activityLogs}
      where ${activityLogs.businessId} = ${businessId}
        and ${activityLogs.type} = 'quote.auto_follow_up_sent'
        and ${activityLogs.createdAt} >= ${sinceIso}
        and ${activityLogs.createdAt} < ${untilIso}
    `),
  ]);

  const attemptsByBucket = new Map(
    attemptRows.map((row) => [row.bucket, num(row.count)]),
  );
  const attemptsTotal = AUTOMATION_ATTEMPT_BUCKETS.reduce(
    (sum, bucket) => sum + (attemptsByBucket.get(bucket) ?? 0),
    0,
  );
  const attempts: AnalyticsRankedItem[] = AUTOMATION_ATTEMPT_BUCKETS.map((bucket) => {
    const count = attemptsByBucket.get(bucket) ?? 0;
    return rankedItem(bucket, count, attemptsTotal);
  });

  const stoppedTotal = stoppedRows.reduce((sum, row) => sum + num(row.count), 0);
  const stopped: AnalyticsRankedItem[] = stoppedRows.map((row) =>
    rankedItem(row.label, num(row.count), stoppedTotal),
  );

  return {
    activeSequences,
    activeLimit: getUsageLimit(plan, "activeAutoFollowUpsPerBusiness"),
    emailsSent: num(emailRows[0]?.count),
    quotesWithAttempts: attemptsTotal - (attemptsByBucket.get("0") ?? 0),
    attempts,
    stopped,
  };
}

type AiImpactResult = {
  impact: AiImpactData;
  readinessBlocked: number;
};

async function getAiImpact(
  businessId: string,
  since: Date,
  until: Date,
): Promise<AiImpactResult> {
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();

  const [draftRows, sentRows] = await Promise.all([
    executeRows<{
      drafted: string | number;
      drafted_sent: string | number;
      missing_info: string | number;
      acknowledged: string | number;
      ready: string | number;
      needs_confirmation: string | number;
      scope_only: string | number;
      blocked: string | number;
    }>(sql`
      select
        count(*) filter (where ${quotes.aiGenerationId} is not null)::int as drafted,
        count(*) filter (
          where ${quotes.aiGenerationId} is not null
            and ${quotes.sentAt} is not null
        )::int as drafted_sent,
        count(*) filter (
          where ${quotes.aiGenerationId} is not null
            and jsonb_array_length(coalesce(${quotes.aiMissingInfo}, '[]'::jsonb)) > 0
        )::int as missing_info,
        count(*) filter (
          where ${quotes.aiAcknowledgedAt} >= ${sinceIso}
            and ${quotes.aiAcknowledgedAt} < ${untilIso}
        )::int as acknowledged,
        count(*) filter (
          where ${quotes.aiGenerationId} is not null
            and ${quotes.aiReadiness} = 'ready'
        )::int as ready,
        count(*) filter (
          where ${quotes.aiGenerationId} is not null
            and ${quotes.aiReadiness} = 'needs_confirmation'
        )::int as needs_confirmation,
        count(*) filter (
          where ${quotes.aiGenerationId} is not null
            and ${quotes.aiReadiness} = 'scope_only'
        )::int as scope_only,
        count(*) filter (
          where ${quotes.aiGenerationId} is not null
            and ${quotes.aiReadiness} = 'needs_confirmation'
            and ${quotes.aiAcknowledgedAt} is null
            and ${quotes.sentAt} is null
        )::int as blocked
      from ${quotes}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.createdAt} >= ${sinceIso}
        and ${quotes.createdAt} < ${untilIso}
    `),
    executeRows<{
      ai_sent: string | number;
      ai_accepted: string | number;
      ai_decided: string | number;
      manual_sent: string | number;
      manual_accepted: string | number;
      manual_decided: string | number;
    }>(sql`
      select
        count(*) filter (where ${quotes.aiGenerationId} is not null)::int as ai_sent,
        count(*) filter (
          where ${quotes.aiGenerationId} is not null and ${quotes.status} = 'accepted'
        )::int as ai_accepted,
        count(*) filter (
          where ${quotes.aiGenerationId} is not null
            and ${quotes.status} in ('accepted', 'rejected', 'expired')
        )::int as ai_decided,
        count(*) filter (where ${quotes.aiGenerationId} is null)::int as manual_sent,
        count(*) filter (
          where ${quotes.aiGenerationId} is null and ${quotes.status} = 'accepted'
        )::int as manual_accepted,
        count(*) filter (
          where ${quotes.aiGenerationId} is null
            and ${quotes.status} in ('accepted', 'rejected', 'expired')
        )::int as manual_decided
      from ${quotes}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.sentAt} >= ${sinceIso}
        and ${quotes.sentAt} < ${untilIso}
    `),
  ]);

  const draft = draftRows[0];
  const sent = sentRows[0];

  const drafted = num(draft?.drafted);
  const readinessTotal =
    num(draft?.ready) + num(draft?.needs_confirmation) + num(draft?.scope_only);
  const readiness: AnalyticsRankedItem[] = [
    rankedItem("Ready", num(draft?.ready), readinessTotal),
    rankedItem(
      "Needs confirmation",
      num(draft?.needs_confirmation),
      readinessTotal,
    ),
    rankedItem("Scope only", num(draft?.scope_only), readinessTotal),
  ];

  const aiSent = num(sent?.ai_sent);
  const manualSent = num(sent?.manual_sent);

  return {
    impact: {
      drafted,
      aiSent,
      aiAccepted: num(sent?.ai_accepted),
      aiWinRate: rate(num(sent?.ai_accepted), num(sent?.ai_decided)),
      manualSent,
      manualAccepted: num(sent?.manual_accepted),
      manualWinRate: rate(num(sent?.manual_accepted), num(sent?.manual_decided)),
      aiShare: rate(aiSent, aiSent + manualSent),
      draftToSentRate: rate(num(draft?.drafted_sent), drafted),
      missingInfoDetected: num(draft?.missing_info),
      acknowledged: num(draft?.acknowledged),
      readiness,
    },
    readinessBlocked: num(draft?.blocked),
  };
}

async function getAgentFunnel(
  businessId: string,
  since: Date,
  until: Date,
): Promise<AgentFunnelData> {
  const [row] = await executeRows<{
    sessions: string | number;
    captured: string | number;
    handoffs: string | number;
    abandoned: string | number;
    active: string | number;
  }>(sql`
    select
      count(*)::int as sessions,
      count(*) filter (where ${agentSessions.inquiryId} is not null)::int as captured,
      count(*) filter (where ${agentSessions.status} = 'human_handoff')::int as handoffs,
      count(*) filter (where ${agentSessions.status} = 'abandoned')::int as abandoned,
      count(*) filter (where ${agentSessions.status} = 'active')::int as active
    from ${agentSessions}
    where ${agentSessions.businessId} = ${businessId}
      and ${agentSessions.createdAt} >= ${since.toISOString()}
      and ${agentSessions.createdAt} < ${until.toISOString()}
  `);

  const sessions = num(row?.sessions);
  return {
    sessions,
    captured: num(row?.captured),
    handoffs: num(row?.handoffs),
    abandoned: num(row?.abandoned),
    active: num(row?.active),
    captureRate: rate(num(row?.captured), sessions),
  };
}

type ReadinessSnapshot = {
  missingInfoDetected: number;
  readinessBlocked: number;
  readinessCompleted: number;
};

async function getKnowledgeData(
  businessId: string,
  plan: PlanTier,
  readiness: ReadinessSnapshot,
): Promise<KnowledgeData> {
  const [row] = await executeRows<{
    files: string | number;
    knowledge_entries: string | number;
  }>(sql`
    select
      (select count(*) from ${businessKnowledgeFiles}
        where ${businessKnowledgeFiles.businessId} = ${businessId})::int as files,
      (select count(*) from ${knowledgeEntries}
        where ${knowledgeEntries.businessId} = ${businessId})::int as knowledge_entries
  `);

  return {
    sources: num(row?.files) + num(row?.knowledge_entries),
    limit: getUsageLimit(plan, "knowledgeSourcesPerBusiness"),
    missingInfoDetected: readiness.missingInfoDetected,
    readinessBlocked: readiness.readinessBlocked,
    readinessCompleted: readiness.readinessCompleted,
  };
}

async function getEmailDelivery(
  businessId: string,
  since: Date,
  until: Date,
): Promise<EmailDeliveryData> {
  const [row] = await executeRows<{
    sent: string | number;
    failed: string | number;
    pending: string | number;
  }>(sql`
    select
      count(*) filter (where ${emailOutbox.status} = 'sent')::int as sent,
      count(*) filter (where ${emailOutbox.status} = 'failed')::int as failed,
      count(*) filter (
        where ${emailOutbox.status} in ('pending', 'sending', 'unknown')
      )::int as pending
    from ${emailOutbox}
    where ${emailOutbox.businessId} = ${businessId}
      and ${emailOutbox.createdAt} >= ${since.toISOString()}
      and ${emailOutbox.createdAt} < ${until.toISOString()}
  `);

  const sent = num(row?.sent);
  const failed = num(row?.failed);

  return {
    sent,
    failed,
    pending: num(row?.pending),
    deliveredRate: rate(sent, sent + failed),
  };
}

async function getVerticalWorkflows(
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

async function computeOperationsData({
  businessId,
  window,
  plan,
}: {
  businessId: string;
  window: AnalyticsWindow;
  plan: PlanTier;
}): Promise<OperationsData> {
  const meta = await getAnalyticsBusinessMetaUncached(businessId);
  const { since, until } = window;

  const [followUp, effectiveness, automation, aiResult, agent, email] = await Promise.all([
    getFollowUpHealth(businessId, since, until),
    getFollowUpEffectiveness(businessId, since, until),
    getAutomationHealth(businessId, plan, since, until),
    getAiImpact(businessId, since, until),
    getAgentFunnel(businessId, since, until),
    getEmailDelivery(businessId, since, until),
  ]);

  const ai = aiResult.impact;
  const readiness: ReadinessSnapshot = {
    missingInfoDetected: ai.missingInfoDetected,
    readinessBlocked: aiResult.readinessBlocked,
    readinessCompleted: ai.acknowledged,
  };

  const [knowledge, verticals] = await Promise.all([
    // Use the caller's effective plan, consistent with the other entitlement
    // meters on this page. Re-resolving from the subscription row can disagree
    // with the authorized caller and silently shrink the knowledge limit.
    getKnowledgeData(businessId, plan, readiness),
    getVerticalWorkflows(businessId, since, until, {
      blocked: readiness.readinessBlocked,
      completed: readiness.readinessCompleted,
    }),
  ]);

  return {
    currency: meta.currency,
    followUp,
    effectiveness,
    automation,
    ai,
    agent,
    knowledge,
    email,
    verticals,
    hasData:
      followUp.pending + followUp.completed + followUp.skipped > 0 ||
      effectiveness.withFollowUp.sent + effectiveness.withoutFollowUp.sent > 0 ||
      automation.emailsSent > 0 ||
      ai.drafted > 0 ||
      agent.sessions > 0 ||
      email.sent + email.failed + email.pending > 0 ||
      verticals.approvals.requested > 0 ||
      verticals.changeOrders.created > 0 ||
      verticals.schedules.created > 0 ||
      verticals.scope.blocksAdded > 0,
  };
}

export async function getOperationsData({
  businessId,
  window,
  plan,
}: {
  businessId: string;
  window: AnalyticsWindow;
  plan: PlanTier;
}): Promise<OperationsData> {
  const suffix = windowCacheSuffix(window);

  if (window.preset === "custom") {
    return withCircuitBreaker(`analytics:operations:${businessId}:${suffix}`, () =>
      computeOperationsData({ businessId, window, plan }),
    );
  }

  return withCircuitBreaker(`analytics:operations:${businessId}:${suffix}`, () =>
    getOperationsDataCached({ businessId, window, plan }),
  );
}

async function getOperationsDataCached({
  businessId,
  window,
  plan,
}: {
  businessId: string;
  window: AnalyticsWindow;
  plan: PlanTier;
}): Promise<OperationsData> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(
    ...getBusinessAnalyticsCacheTags(businessId, `operations:${windowCacheSuffix(window)}`),
  );

  return computeOperationsData({ businessId, window, plan });
}
