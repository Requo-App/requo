/** Overview usage meters: plan quota consumption displays. */
/**
 * Overview tab: attention items, receivables, usage meters, and the composed overview payload.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, gte, sql } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  agentSessions,
} from "@/lib/db/schema";
import type { PlanTier } from "@/lib/plans/plans";
import { getUsageLimit } from "@/lib/plans/usage-limits";
import {
  getActiveAutoFollowUpCount,
  getMonthlyAutoFollowUpSendCount,
  getMonthlyRequoDocumentSendCount,
} from "@/lib/plans/usage";
import { getMonthlyUsageSummary } from "@/lib/ai/usage-limiter";
import type {
  AnalyticsUsageMeter,
} from "@/features/analytics/types";

import { num } from "./queries-shared";

export async function getOverviewUsageMeters(
  businessId: string,
  plan: PlanTier,
): Promise<AnalyticsUsageMeter[]> {
  const [ai, quoteEmails, autoFollowUpActive, autoFollowUpEmails, agentSessionCount] =
    await Promise.all([
      getMonthlyUsageSummary(businessId, plan),
      getMonthlyRequoDocumentSendCount(businessId),
      getActiveAutoFollowUpCount(businessId),
      getMonthlyAutoFollowUpSendCount(businessId),
      db
        .select({ value: sql<number>`count(*)` })
        .from(agentSessions)
        .where(
          and(
            eq(agentSessions.businessId, businessId),
            gte(
              agentSessions.createdAt,
              new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)),
            ),
          ),
        ),
    ]);

  const quoteEmailLimit = getUsageLimit(plan, "requoDocumentEmailsPerMonth");
  const activeLimit = getUsageLimit(plan, "activeAutoFollowUpsPerBusiness");
  const agentLimit = getUsageLimit(plan, "agentSessionsPerMonth");

  const meters: AnalyticsUsageMeter[] = [
    {
      key: "ai-drafts",
      label: "AI quote drafts",
      used: ai.used,
      limit: ai.limit,
      unit: "credits",
      hint: "Weighted credits used this month.",
      href: null,
      upgradeFeature: null,
    },
    {
      key: "quote-emails",
      label: "Requo email sends",
      used: quoteEmails,
      limit: quoteEmailLimit,
      unit: "sends",
      hint: "Quote and invoice emails sent through Requo this month.",
      href: null,
      upgradeFeature: null,
    },
    {
      key: "auto-follow-ups",
      label: "Active auto follow-ups",
      used: autoFollowUpActive,
      limit: activeLimit,
      unit: "sequences",
      hint:
        autoFollowUpEmails > 0
          ? `${autoFollowUpEmails} automatic emails sent this month.`
          : "Sequences that send follow-up emails for you.",
      href: null,
      upgradeFeature: activeLimit === 0 ? "autoFollowUps" : null,
    },
  ];

  if (agentLimit !== 0) {
    meters.push({
      key: "agent-sessions",
      label: "Agent sessions",
      used: num(agentSessionCount[0]?.value),
      limit: agentLimit,
      unit: "sessions",
      hint: "Public chat sessions handled by your Agent this month.",
      href: null,
      upgradeFeature: agentLimit === 0 ? "agent" : null,
    });
  }

  return meters;
}
