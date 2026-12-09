/**
 * Operations tab: follow-up health/effectiveness, automation health, AI impact, agent funnel, knowledge readiness, email delivery, vertical workflows.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import {
  getBusinessAnalyticsCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import type { PlanTier } from "@/lib/plans/plans";
import {
  type AnalyticsWindow,
} from "@/features/analytics/lib/window";
import type {
  OperationsData,
} from "@/features/analytics/types";

import { windowCacheSuffix } from "./queries-shared";
import { getAnalyticsBusinessMetaUncached } from "./queries-meta";
import { getAiImpact, getAutomationHealth } from "./queries-operations-automation";
import {
  getFollowUpEffectiveness,
  getFollowUpHealth,
} from "./queries-operations-followups";
import {
  getAgentFunnel,
  getEmailDelivery,
  getKnowledgeData,
  type ReadinessSnapshot,
} from "./queries-operations-insights";
import { getVerticalWorkflows } from "./queries-operations-verticals";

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

