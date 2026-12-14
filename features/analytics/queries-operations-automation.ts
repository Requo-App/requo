/** Operations tab automation health and AI impact sections. */
import "server-only";

import { sql } from "drizzle-orm";

import { executeRows } from "@/lib/db/client";
import {
  activityLogs,
  quotes,
} from "@/lib/db/schema";
import type { PlanTier } from "@/lib/plans/plans";
import { getUsageLimit } from "@/lib/plans/usage-limits";
import {
  getActiveAutoFollowUpCount,
} from "@/lib/plans/usage";
import type {
  AiImpactData,
  AnalyticsRankedItem,
  AutomationHealthData,
} from "@/features/analytics/types";

import { num, rate, rankedItem } from "./queries-shared";

export const AUTOMATION_ATTEMPT_BUCKETS = ["0", "1", "2", "3+"] as const;

export async function getAutomationHealth(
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

export type AiImpactResult = {
  impact: AiImpactData;
  readinessBlocked: number;
};

export async function getAiImpact(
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
