/**
 * Business analytics meta (plan/currency/benchmark context) shared by every tab section.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import { resolveEffectivePlanFromSubscriptionFields } from "@/lib/billing/subscription-service";
import {
  getBusinessAnalyticsCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import { db } from "@/lib/db/client";
import {
  businesses,
} from "@/lib/db/schema";
import { businessSubscriptions } from "@/lib/db/schema/subscriptions";
import type { PlanTier } from "@/lib/plans/plans";

export type AnalyticsBusinessMeta = {
  currency: string;
  plan: PlanTier;
  industryCategory: string | null;
  createdAt: Date;
};

export async function getAnalyticsBusinessMetaUncached(
  businessId: string,
): Promise<AnalyticsBusinessMeta> {
  const [row] = await db
    .select({
      currency: businesses.defaultCurrency,
      subscriptionStatus: businessSubscriptions.status,
      subscriptionPlan: businessSubscriptions.plan,
      subscriptionBillingProvider: businessSubscriptions.billingProvider,
      subscriptionCurrentPeriodEnd: businessSubscriptions.currentPeriodEnd,
      subscriptionTrialEndsAt: businessSubscriptions.trialEndsAt,
      industryCategory: businesses.industryCategory,
      createdAt: businesses.createdAt,
    })
    .from(businesses)
    .leftJoin(
      businessSubscriptions,
      eq(businessSubscriptions.businessId, businesses.id),
    )
    .where(eq(businesses.id, businessId))
    .limit(1);

  return {
    currency: row?.currency ?? "USD",
    // Resolve from the subscription row so time-based grace/cancellation
    // cutoffs are reflected even before the daily expiry cron updates the
    // denormalized `businesses.plan` cache.
    plan: resolveEffectivePlanFromSubscriptionFields({
      status: row?.subscriptionStatus ?? null,
      plan: row?.subscriptionPlan ?? null,
      billingProvider: row?.subscriptionBillingProvider ?? null,
      currentPeriodEnd: row?.subscriptionCurrentPeriodEnd ?? null,
      trialEndsAt: row?.subscriptionTrialEndsAt ?? null,
    }),
    industryCategory: row?.industryCategory ?? null,
    createdAt: row?.createdAt ?? new Date(),
  };
}

// React.cache dedupes concurrent calls inside one request (toolbar, content
// and overview compute all ask for the same meta) on a cold cache.
export const getAnalyticsBusinessMeta = cache(async (
  businessId: string,
): Promise<AnalyticsBusinessMeta> => {
  return withCircuitBreaker(`analytics:meta:${businessId}`, () =>
    getAnalyticsBusinessMetaCached(businessId),
  );
});

async function getAnalyticsBusinessMetaCached(
  businessId: string,
): Promise<AnalyticsBusinessMeta> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessAnalyticsCacheTags(businessId));

  return getAnalyticsBusinessMetaUncached(businessId);
}
