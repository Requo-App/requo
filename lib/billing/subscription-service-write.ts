/**
 * Subscription writes: activation, pending creation, status updates,
 * cancel, and expiry — each invalidating the plan-tier cache.
 */
import "server-only";

/**
 * Core subscription operations for business-level billing.
 *
 * Subscriptions are owned by businesses. Businesses without a row are
 * implicitly on the free plan.
 */

import { eq } from "drizzle-orm";

import {
  isBillingEnabled,
  isBillingProviderEnabled,
} from "@/lib/deployment";
import { enforceLiveServiceLimit } from "@/lib/billing/live-service-enforcement";
import { db } from "@/lib/db/client";
import { businesses } from "@/lib/db/schema/businesses";
import { newEntityId } from "@/lib/ids";
import {
  businessSubscriptions,
  type BillingCurrency,
  type BillingProvider,
  type SubscriptionStatus,
} from "@/lib/db/schema/subscriptions";
import { type PlanTier } from "@/lib/plans/plans";

import type {
  BusinessSubscriptionRow,
} from "./subscription-service-plan";
import { invalidatePlanTierCache, lockBusinessSubscription } from "./subscription-service-read";
import {
  isPreTrialPeriodEvent,
  isStaleProviderEvent,
  resolveEffectivePlanFromSubscription,
} from "./subscription-service-plan";
/* ── Write ─────────────────────────────────────────────────────────────────── */

export type ActivateSubscriptionParams = {
  businessId: string;
  plan: PlanTier;
  provider: BillingProvider;
  currency: BillingCurrency;
  status?: SubscriptionStatus;
  providerCustomerId?: string | null;
  providerSubscriptionId?: string | null;
  providerCheckoutId?: string | null;
  paymentMethod?: string | null;
  currentPeriodStart?: Date | null;
  currentPeriodEnd?: Date | null;
  providerEventAt?: Date | null;
};

/**
 * Creates or updates a business subscription to an active state.
 *
 * The subscription write and the denormalized `businesses.plan` update
 * run in a single transaction: if either fails, both roll back, so the
 * cache can never drift from the authoritative subscription row.
 */
export async function activateSubscription(
  params: ActivateSubscriptionParams,
): Promise<BusinessSubscriptionRow> {
  // Defence in depth: checkout and webhook routes already 404 when billing is
  // disabled, and admin billing controls are hidden. No caller may create a
  // Cloud subscription record on an installation without a billing driver.
  if (!isBillingEnabled()) {
    throw new Error(
      "Requo Cloud subscription billing is not available in self-hosted mode.",
    );
  }

  if (!isBillingProviderEnabled(params.provider)) {
    throw new Error(`Billing provider ${params.provider} is not enabled.`);
  }

  const now = new Date();

  const subscription = await db.transaction(async (tx) => {
    await lockBusinessSubscription(tx, params.businessId);

    const [existing] = await tx
      .select()
      .from(businessSubscriptions)
      .where(eq(businessSubscriptions.businessId, params.businessId))
      .limit(1)
      .for("update");

    if (
      existing &&
      isPreTrialPeriodEvent(params.providerEventAt, existing)
    ) {
      return existing;
    }

    if (
      existing &&
      isStaleProviderEvent(params.providerEventAt, existing.providerEventAt)
    ) {
      return existing;
    }

    let subscription: BusinessSubscriptionRow;

    if (existing) {
      const [updated] = await tx
        .update(businessSubscriptions)
        .set({
          status: params.status ?? "active",
          plan: params.plan,
          billingProvider: params.provider,
          billingCurrency: params.currency,
          providerCustomerId: params.providerCustomerId ?? existing.providerCustomerId,
          providerSubscriptionId:
            params.providerSubscriptionId ?? existing.providerSubscriptionId,
          providerCheckoutId:
            params.providerCheckoutId ?? existing.providerCheckoutId,
          paymentMethod: params.paymentMethod ?? existing.paymentMethod,
          currentPeriodStart: params.currentPeriodStart ?? now,
          currentPeriodEnd: params.currentPeriodEnd ?? null,
          canceledAt: null,
          // Subscribing during a trial converts it into a paid subscription.
          trialEndsAt: null,
          providerEventAt:
            params.providerEventAt ?? existing.providerEventAt,
          updatedAt: now,
        })
        .where(eq(businessSubscriptions.id, existing.id))
        .returning();

      subscription = updated!;
    } else {
      const [created] = await tx
        .insert(businessSubscriptions)
        .values({
          id: newEntityId(),
          businessId: params.businessId,
          status: params.status ?? "active",
          plan: params.plan,
          billingProvider: params.provider,
          billingCurrency: params.currency,
          providerCustomerId: params.providerCustomerId ?? null,
          providerSubscriptionId: params.providerSubscriptionId ?? null,
          providerCheckoutId: params.providerCheckoutId ?? null,
          paymentMethod: params.paymentMethod ?? null,
          currentPeriodStart: params.currentPeriodStart ?? now,
          currentPeriodEnd: params.currentPeriodEnd ?? null,
          trialEndsAt: null,
          providerEventAt: params.providerEventAt ?? null,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: businessSubscriptions.businessId,
          set: {
            status: params.status ?? "active",
            plan: params.plan,
            billingProvider: params.provider,
            billingCurrency: params.currency,
            providerCustomerId: params.providerCustomerId ?? null,
            providerSubscriptionId: params.providerSubscriptionId ?? null,
            providerCheckoutId: params.providerCheckoutId ?? null,
            paymentMethod: params.paymentMethod ?? null,
            currentPeriodStart: params.currentPeriodStart ?? now,
            currentPeriodEnd: params.currentPeriodEnd ?? null,
            canceledAt: null,
            trialEndsAt: null,
            providerEventAt: params.providerEventAt ?? null,
            updatedAt: now,
          },
        })
        .returning();

      subscription = created!;
    }

    // Keep the denormalized businesses.plan column in sync so UI reads
    // are immediately consistent without waiting for cache revalidation.
    // The value is the *effective* plan derived from the subscription row,
    // not the requested plan: a non-active status (pending, incomplete)
    // must never leave a paid plan behind in the read cache.
    const effectivePlan = resolveEffectivePlanFromSubscription(subscription);

    await tx
      .update(businesses)
      .set({
        plan: effectivePlan,
        updatedAt: now,
      })
      .where(eq(businesses.id, params.businessId));

    await enforceLiveServiceLimit(tx, params.businessId, effectivePlan);

    return subscription;
  });

  invalidatePlanTierCache(params.businessId);

  return subscription;
}

/**
 * Creates a pending subscription while checkout confirmation is pending.
 */
export async function createPendingSubscription(
  params: Omit<ActivateSubscriptionParams, "status">,
): Promise<BusinessSubscriptionRow> {
  return activateSubscription({ ...params, status: "pending" });
}

/**
 * Updates a subscription status from a provider event.
 *
 * The subscription row and the denormalized `businesses.plan` read cache
 * are written in one transaction, so the cache can never drift from the
 * authoritative row. Without the `businesses.plan` sync, a revoked or
 * expired business keeps its paid plan in the column and every reader of
 * that column keeps granting paid entitlements.
 */
export async function updateSubscriptionStatus(
  businessId: string,
  status: SubscriptionStatus,
  updates?: {
    providerSubscriptionId?: string | null;
    providerCustomerId?: string | null;
    paymentMethod?: string | null;
    currentPeriodStart?: Date | null;
    currentPeriodEnd?: Date | null;
    canceledAt?: Date | null;
    providerEventAt?: Date | null;
    /**
     * Conditional expiry guard for the scheduled job. The row is re-read
     * under lock, so a recovery webhook that landed after the job's scan
     * must win instead of being overwritten by the stale batch row.
     */
    guard?: {
      status?: SubscriptionStatus;
      currentPeriodEndBefore?: Date;
      trialEndsAtBefore?: Date;
    };
  },
): Promise<BusinessSubscriptionRow | null> {
  const now = new Date();

  const result = await db.transaction(async (tx) => {
    await lockBusinessSubscription(tx, businessId);

    const [existing] = await tx
      .select()
      .from(businessSubscriptions)
      .where(eq(businessSubscriptions.businessId, businessId))
      .limit(1)
      .for("update");

    if (!existing) {
      return null;
    }

    if (isPreTrialPeriodEvent(updates?.providerEventAt, existing)) {
      return { row: existing, changed: false };
    }

    if (isStaleProviderEvent(updates?.providerEventAt, existing.providerEventAt)) {
      return { row: existing, changed: false };
    }

    if (
      updates?.guard?.status &&
      existing.status !== updates.guard.status
    ) {
      return { row: existing, changed: false };
    }

    if (
      updates?.guard?.currentPeriodEndBefore &&
      existing.currentPeriodEnd &&
      existing.currentPeriodEnd >= updates.guard.currentPeriodEndBefore
    ) {
      return { row: existing, changed: false };
    }

    if (
      updates?.guard?.trialEndsAtBefore &&
      existing.trialEndsAt &&
      existing.trialEndsAt >= updates.guard.trialEndsAtBefore
    ) {
      return { row: existing, changed: false };
    }

    const [row] = await tx
      .update(businessSubscriptions)
      .set({
        status,
        // A row leaving the trial state must not keep a stale trial window.
        trialEndsAt: status === "trialing" ? existing.trialEndsAt : null,
        providerSubscriptionId:
          updates?.providerSubscriptionId ?? existing.providerSubscriptionId,
        providerCustomerId:
          updates?.providerCustomerId ?? existing.providerCustomerId,
        paymentMethod: updates?.paymentMethod ?? existing.paymentMethod,
        currentPeriodStart:
          updates?.currentPeriodStart ?? existing.currentPeriodStart,
        currentPeriodEnd:
          updates?.currentPeriodEnd ?? existing.currentPeriodEnd,
        canceledAt:
          status === "active"
            ? null
            : updates?.canceledAt ?? existing.canceledAt,
        providerEventAt:
          updates?.providerEventAt ?? existing.providerEventAt,
        updatedAt: now,
      })
      .where(eq(businessSubscriptions.id, existing.id))
      .returning();

    if (!row) {
      return null;
    }

    const effectivePlan = resolveEffectivePlanFromSubscription(row);

    await tx
      .update(businesses)
      .set({
        plan: effectivePlan,
        updatedAt: now,
      })
      .where(eq(businesses.id, businessId));

    await enforceLiveServiceLimit(tx, businessId, effectivePlan);

    return { row, changed: true };
  });

  if (result?.changed) {
    invalidatePlanTierCache(businessId);
  }

  return result?.row ?? null;
}

/**
 * Updates a subscription's payment method (e.g. from a transaction).
 */

/**
 * Marks a subscription as canceled. The user keeps paid access
 * until `currentPeriodEnd`.
 */
export async function cancelSubscription(
  businessId: string,
): Promise<BusinessSubscriptionRow | null> {
  if (!isBillingEnabled()) {
    throw new Error(
      "Requo Cloud subscription billing is not available in self-hosted mode.",
    );
  }

  return updateSubscriptionStatus(businessId, "canceled", {
    canceledAt: new Date(),
  });
}

/**
 * Marks a business subscription as expired and downgrades that business's
 * denormalized plan to free.
 */
export async function expireSubscription(
  businessId: string,
  providerEventAt?: Date | null,
  guard?: {
    status?: SubscriptionStatus;
    currentPeriodEndBefore?: Date;
    trialEndsAtBefore?: Date;
  },
): Promise<BusinessSubscriptionRow | null> {
  return updateSubscriptionStatus(businessId, "expired", {
    providerEventAt,
    guard,
  });
}

/* ── Pro trial ────────────────────────────────────────────────────────────── */

/**
 * Returns whether the user has ever claimed a business Pro trial.
 *
 * Claims are owner-level and survive business deletion, so an owner cannot
 * restart the trial by deleting and recreating a business.
 */
