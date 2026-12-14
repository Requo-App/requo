/**
 * Pure subscription plan resolution: effective-plan rules over subscription
 * rows/fields, past-due grace, trial windows, and stored-currency policy.
 * No database access — the read/write layers consume these.
 */
import "server-only";

/**
 * Core subscription operations for business-level billing.
 *
 * Subscriptions are owned by businesses. Businesses without a row are
 * implicitly on the free plan.
 */

import {
  getEntitlementPolicy,
  selfHostedEntitlementPlan,
} from "@/lib/deployment";
import { db } from "@/lib/db/client";
import {
  businessSubscriptions,
  type BillingProvider,
  type SubscriptionStatus,
} from "@/lib/db/schema/subscriptions";
import { PRO_TRIAL_MS, type PlanTier } from "@/lib/plans/plans";

export type BusinessSubscriptionRow = typeof businessSubscriptions.$inferSelect;

export type DatabaseClient =
  | typeof db
  | Parameters<Parameters<typeof db.transaction>[0]>[0];

export type SubscriptionLike = {
  status: SubscriptionStatus;
  plan: string;
  billingProvider?: BillingProvider | null;
  currentPeriodEnd: Date | null;
  trialEndsAt?: Date | null;
};

/**
 * Local grace window after a failed renewal. Polar retries dunning on its
 * own schedule, but paid access must not last forever if the webhook route
 * or dunning never recovers.
 */
export const PAST_DUE_GRACE_DAYS = 7;
export const PAST_DUE_GRACE_MS =
  PAST_DUE_GRACE_DAYS * 24 * 60 * 60 * 1000;

export function getPastDueGraceEnd(currentPeriodEnd: Date | null): Date | null {
  if (!currentPeriodEnd) return null;
  return new Date(currentPeriodEnd.getTime() + PAST_DUE_GRACE_MS);
}

/** End date for a Pro trial started at `now`. */
export function getProTrialEndsAt(now = new Date()): Date {
  return new Date(now.getTime() + PRO_TRIAL_MS);
}

/** Whether a subscription is inside its Pro trial window. */
export function isTrialSubscription(
  subscription: Pick<SubscriptionLike, "status" | "trialEndsAt">,
): boolean {
  return (
    subscription.status === "trialing" &&
    subscription.trialEndsAt != null &&
    subscription.trialEndsAt > new Date()
  );
}

/**
 * Whether an existing subscription keeps charging its stored billing currency.
 *
 * Active and past-due subscriptions are updated in place at Polar, and paused
 * or still-canceled subscriptions are handled in the billing portal, so their
 * stored currency is what the provider charges. A trial, free, expired, or
 * ended-canceled row starts a fresh checkout, which Polar prices from the
 * visitor's current market instead.
 */
export function usesStoredBillingCurrency(
  subscription: Pick<SubscriptionLike, "status" | "currentPeriodEnd">,
  now = new Date(),
): boolean {
  switch (subscription.status) {
    case "active":
    case "past_due":
    case "paused":
      return true;
    case "canceled":
      return (
        subscription.currentPeriodEnd != null &&
        subscription.currentPeriodEnd > now
      );
    default:
      return false;
  }
}

/**
 * Serializes subscription writes per business. `SELECT ... FOR UPDATE`
 * cannot lock a row that does not exist yet, so two first events could
 * otherwise both pass the stale check and race the unique insert.
 *
 * Exported for prepaid (PayMongo) activation, which writes the subscription,
 * intent, and payment-attempt rows in one transaction and must share this lock
 * with Polar webhook writes.
 */

/**
 * Pure function that resolves the effective business plan from a
 * subscription row. Exported for unit testing.
 */
export function resolveEffectivePlanFromSubscription(
  subscription: SubscriptionLike,
): PlanTier {
  if (getEntitlementPolicy() === "full") {
    return selfHostedEntitlementPlan;
  }

  switch (subscription.status) {
    case "trialing":
      // Trials always grant Pro, regardless of the stored plan column. Once
      // the trial window passes, the business falls back to Free until it
      // subscribes. The daily expiry job also flips the row to `expired`.
      return isTrialSubscription(subscription) ? "pro" : "free";

    case "active":
      // Polar keeps an `active` row current through renewal webhooks. A
      // prepaid PayMongo term has no renewal event, so access ends exactly at
      // `currentPeriodEnd` — even before the daily expiry job flips the row.
      if (subscription.billingProvider === "paymongo") {
        return subscription.currentPeriodEnd &&
          subscription.currentPeriodEnd > new Date()
          ? (subscription.plan as PlanTier)
          : "free";
      }

      return subscription.plan as PlanTier;

    case "canceled":
      // Still active until end of billing period
      if (
        subscription.currentPeriodEnd &&
        subscription.currentPeriodEnd > new Date()
      ) {
        return subscription.plan as PlanTier;
      }
      return "free";

    case "past_due": {
      const graceEnd = getPastDueGraceEnd(subscription.currentPeriodEnd);
      return graceEnd && graceEnd > new Date()
        ? (subscription.plan as PlanTier)
        : "free";
    }

    case "pending":
    case "paused":
    case "expired":
    case "incomplete":
    case "free":
    default:
      return "free";
  }
}

/**
 * Null-safe variant for queries that left-join `business_subscriptions`.
 * Self-hosted installations have no subscription row, so they resolve to the
 * full product tier. On Cloud, a business without a subscription row is Free.
 */
export function resolveEffectivePlanFromSubscriptionFields(
  subscription:
    | {
        status: SubscriptionStatus | null;
        plan: string | null;
        billingProvider?: BillingProvider | null;
        currentPeriodEnd: Date | null;
        trialEndsAt?: Date | null;
      }
    | null
    | undefined,
): PlanTier {
  if (getEntitlementPolicy() === "full") {
    return selfHostedEntitlementPlan;
  }

  if (!subscription?.status || !subscription.plan) {
    return "free";
  }

  return resolveEffectivePlanFromSubscription({
    status: subscription.status,
    plan: subscription.plan,
    billingProvider: subscription.billingProvider,
    currentPeriodEnd: subscription.currentPeriodEnd,
    trialEndsAt: subscription.trialEndsAt,
  });
}

export function isStaleProviderEvent(
  incoming: Date | null | undefined,
  existing: Date | null | undefined,
): boolean {
  return !!incoming && !!existing && incoming.getTime() < existing.getTime();
}

/**
 * A provider event timestamped before the current local trial started belongs
 * to a previous subscription state. Polar can deliver those events late; they
 * must not expire or replace the trial.
 */
export function isPreTrialPeriodEvent(
  eventAt: Date | null | undefined,
  existing:
    | {
        status: SubscriptionStatus;
        currentPeriodStart: Date | null;
      }
    | null
    | undefined,
): boolean {
  return (
    existing?.status === "trialing" &&
    !!eventAt &&
    !!existing.currentPeriodStart &&
    eventAt.getTime() < existing.currentPeriodStart.getTime()
  );
}

/* ── Write ─────────────────────────────────────────────────────────────────── */

