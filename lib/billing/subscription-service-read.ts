/**
 * Subscription reads: advisory locks, cache invalidation, and cached
 * effective-plan resolution over the durable rows.
 */
import "server-only";

/**
 * Core subscription operations for business-level billing.
 *
 * Subscriptions are owned by businesses. Businesses without a row are
 * implicitly on the free plan.
 */

import { eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";

import {
  getEntitlementPolicy,
  selfHostedEntitlementPlan,
} from "@/lib/deployment";
import { db } from "@/lib/db/client";
import {
  billingShellCacheLife,
  getBusinessBillingCacheTags,
} from "@/lib/cache/shell-tags";
import {
  businessSubscriptions,
} from "@/lib/db/schema/subscriptions";
import { type PlanTier } from "@/lib/plans/plans";

import type {
  BusinessSubscriptionRow,
} from "./subscription-service-plan";
import { resolveEffectivePlanFromSubscription } from "./subscription-service-plan";
export const businessSubscriptionLockNamespace = 903_118_247;
export const businessTrialLockNamespace = 903_118_248;

export async function lockBusinessSubscription(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  businessId: string,
) {
  await tx.execute(
    sql`select pg_advisory_xact_lock(${businessSubscriptionLockNamespace}, hashtext(${businessId}))`,
  );
}

export function invalidatePlanTierCache(businessId: string) {
  for (const tag of getBusinessBillingCacheTags(businessId)) {
    revalidateTag(tag, "max");
  }
}

/**
 * Returns the subscription row for a business, or `null` if no subscription
 * exists (business is implicitly free).
 */
export async function getBusinessSubscription(
  businessId: string,
): Promise<BusinessSubscriptionRow | null> {
  const [row] = await db
    .select()
    .from(businessSubscriptions)
    .where(eq(businessSubscriptions.businessId, businessId))
    .limit(1);

  return row ?? null;
}

/**
 * Cached read helper for request/render paths. Mutation and webhook paths
 * should keep using `getBusinessSubscription` for fresh pre-write reads.
 */
export async function getCachedBusinessSubscription(
  businessId: string,
): Promise<BusinessSubscriptionRow | null> {
  "use cache";

  cacheLife(billingShellCacheLife);
  cacheTag(...getBusinessBillingCacheTags(businessId));

  return getBusinessSubscription(businessId);
}

/**
 * Resolves the effective plan for a business.
 */
export async function getEffectivePlanForBusiness(
  businessId: string,
): Promise<PlanTier> {
  if (getEntitlementPolicy() === "full") {
    return selfHostedEntitlementPlan;
  }

  const subscription = await getBusinessSubscription(businessId);

  if (!subscription) {
    return "free";
  }

  return resolveEffectivePlanFromSubscription(subscription);
}

export async function getCachedEffectivePlanForBusiness(
  businessId: string,
): Promise<PlanTier> {
  if (getEntitlementPolicy() === "full") {
    return selfHostedEntitlementPlan;
  }

  // Resolve the effective plan outside the cache boundary. The subscription
  // row is cached, but trial end and period-end calculations depend on the
  // current time, so caching the result would keep granting Pro after a trial
  // or billing period ended.
  const subscription = await getCachedBusinessSubscription(businessId);

  if (!subscription) {
    return "free";
  }

  return resolveEffectivePlanFromSubscription(subscription);
}

/**
 * Pure function that resolves the effective business plan from a
 * subscription row. Exported for unit testing.
 */
