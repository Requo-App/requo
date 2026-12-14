/**
 * Business trial claims and start-trial orchestration (owner-level,
 * survives business deletion).
 */
import "server-only";

/**
 * Core subscription operations for business-level billing.
 *
 * Subscriptions are owned by businesses. Businesses without a row are
 * implicitly on the free plan.
 */

import { eq, sql } from "drizzle-orm";

import { normalizeBillingCurrency } from "@/lib/billing/currency";
import { enforceLiveServiceLimit } from "@/lib/billing/live-service-enforcement";
import { db } from "@/lib/db/client";
import { businesses } from "@/lib/db/schema/businesses";
import { newEntityId } from "@/lib/ids";
import {
  businessSubscriptions,
  businessTrialClaims,
} from "@/lib/db/schema/subscriptions";

import type {
  BusinessSubscriptionRow,
  DatabaseClient,
} from "./subscription-service-plan";
import { getProTrialEndsAt } from "./subscription-service-plan";
import {
  businessTrialLockNamespace,
  invalidatePlanTierCache,
} from "./subscription-service-read";
export async function hasBusinessTrialClaim(
  userId: string,
  client: DatabaseClient = db,
): Promise<boolean> {
  const [row] = await client
    .select({ userId: businessTrialClaims.userId })
    .from(businessTrialClaims)
    .where(eq(businessTrialClaims.userId, userId))
    .limit(1);

  return Boolean(row);
}

/**
 * Whether an owner can start the one-time Pro trial for a business.
 *
 * A claim consumes the owner's only trial. Passing `businessId` also checks
 * that the business is not already on a live (or pending) subscription.
 */
export async function canStartBusinessTrial({
  userId,
  businessId,
  client = db,
}: {
  userId: string;
  businessId?: string;
  client?: DatabaseClient;
}): Promise<boolean> {
  if (await hasBusinessTrialClaim(userId, client)) {
    return false;
  }

  if (!businessId) {
    return true;
  }

  const [subscription] = await client
    .select({
      status: businessSubscriptions.status,
      currentPeriodEnd: businessSubscriptions.currentPeriodEnd,
    })
    .from(businessSubscriptions)
    .where(eq(businessSubscriptions.businessId, businessId))
    .limit(1);

  if (!subscription) {
    return true;
  }

  const now = new Date();
  const status = subscription.status;

  if (status === "canceled") {
    return !subscription.currentPeriodEnd || subscription.currentPeriodEnd <= now;
  }

  return status === "free" || status === "expired";
}

export type StartBusinessTrialResult =
  | {
      ok: true;
      subscription: BusinessSubscriptionRow;
      trialEndsAt: Date;
    }
  | {
      ok: false;
      reason: "not-found" | "already-claimed" | "already-subscribed";
    };

/**
 * Starts the one-time 14-day Pro trial for a business.
 *
 * The claim row and the subscription write happen in one transaction, so a
 * failed start never consumes the claim. `businessId` is verified against the
 * owner here as defence in depth; callers must still authorize the action.
 */
export async function startBusinessTrial({
  businessId,
  userId,
  currency = "USD",
  client,
  now = new Date(),
}: {
  businessId: string;
  userId: string;
  currency?: string | null;
  client?: DatabaseClient;
  now?: Date;
}): Promise<StartBusinessTrialResult> {
  const run = async (tx: DatabaseClient): Promise<StartBusinessTrialResult> => {
    // Serialize trial starts for one owner. The claim's primary key is the
    // final arbiter, but the lock produces a clean "already claimed" result
    // instead of a unique-violation error under concurrency.
    await tx.execute(
      sql`select pg_advisory_xact_lock(${businessTrialLockNamespace}, hashtext(${userId}))`,
    );

    const [business] = await tx
      .select({
        ownerUserId: businesses.ownerUserId,
        defaultCurrency: businesses.defaultCurrency,
      })
      .from(businesses)
      .where(eq(businesses.id, businessId))
      .limit(1);

    if (!business || business.ownerUserId !== userId) {
      return { ok: false, reason: "not-found" };
    }

    if (await hasBusinessTrialClaim(userId, tx)) {
      return { ok: false, reason: "already-claimed" };
    }

    const [existing] = await tx
      .select()
      .from(businessSubscriptions)
      .where(eq(businessSubscriptions.businessId, businessId))
      .limit(1)
      .for("update");

    if (
      existing &&
      existing.status !== "free" &&
      existing.status !== "expired" &&
      !(
        existing.status === "canceled" &&
        (!existing.currentPeriodEnd || existing.currentPeriodEnd <= now)
      )
    ) {
      return { ok: false, reason: "already-subscribed" };
    }

    const trialEndsAt = getProTrialEndsAt(now);

    await tx.insert(businessTrialClaims).values({
      userId,
      businessId,
      claimedAt: now,
    });

    let subscription: BusinessSubscriptionRow;

    if (existing) {
      const [updated] = await tx
        .update(businessSubscriptions)
        .set({
          status: "trialing",
          plan: "pro",
          billingCurrency: normalizeBillingCurrency(
            currency ?? business.defaultCurrency,
          ),
          // A local trial has no Polar subscription, checkout, or payment
          // method. Clear provider leftovers from a previous paid term so they
          // are not presented as current trial state.
          providerCustomerId: null,
          providerSubscriptionId: null,
          providerCheckoutId: null,
          paymentMethod: null,
          trialEndsAt,
          currentPeriodStart: now,
          currentPeriodEnd: trialEndsAt,
          canceledAt: null,
          // Record the local trial start as the event-ordering barrier so
          // delayed provider events from a previous term are ignored.
          providerEventAt: now,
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
          businessId,
          status: "trialing",
          plan: "pro",
          billingProvider: "polar",
          billingCurrency: normalizeBillingCurrency(
            currency ?? business.defaultCurrency,
          ),
          trialEndsAt,
          currentPeriodStart: now,
          currentPeriodEnd: trialEndsAt,
          providerEventAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      subscription = created!;
    }

    await tx
      .update(businesses)
      .set({ plan: "pro", updatedAt: now })
      .where(eq(businesses.id, businessId));

    await enforceLiveServiceLimit(tx, businessId, "pro");

    return { ok: true, subscription, trialEndsAt };
  };

  const result = client
    ? await run(client)
    : await db.transaction((tx) => run(tx));

  if (result.ok) {
    invalidatePlanTierCache(businessId);
  }

  return result;
}

/* ── Polar sync ───────────────────────────────────────────────────────────── */

/**
 * Fetches the latest subscription for a business from Polar and applies
 * it locally. Used after checkout redirect to close the race between
 * the browser redirect and webhook delivery.
 *
 * Returns the activated plan name (e.g. "pro", "business") on success,
 * or `false` if no active subscription was found on Polar's side.
 */
