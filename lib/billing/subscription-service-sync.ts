/**
 * Polar sync: stale-event and pre-trial-period guards plus the
 * provider-to-local subscription reconciliation.
 */
import "server-only";

/**
 * Core subscription operations for business-level billing.
 *
 * Subscriptions are owned by businesses. Businesses without a row are
 * implicitly on the free plan.
 */

import { normalizeBillingCurrency } from "@/lib/billing/currency";
import {
  isBillingProviderEnabled,
} from "@/lib/deployment";
import { type PlanTier } from "@/lib/plans/plans";

import { activateSubscription } from "./subscription-service-write";

/* ── Read ──────────────────────────────────────────────────────────────────── */

/**
 * Invalidates the cached reads that depend on a business's plan.
 *
 * `revalidateTag` (not `updateTag`) because subscription writes happen in
 * Route Handlers — the Polar webhooks and the expiry cron — where
 * `updateTag` is unsupported.
 *
 * The business scope tag is included on purpose: plan-gated reads such as
 * the inquiry form config are resolved against the plan, so they must
 * converge with the subscription change too.
 */

export async function syncSubscriptionFromPolar(
  businessId: string,
): Promise<PlanTier | false> {
  if (!isBillingProviderEnabled("polar")) {
    return false;
  }

  const { env: envVars, isPolarConfigured } = await import("@/lib/env");

  if (!isPolarConfigured || !envVars.POLAR_ACCESS_TOKEN) {
    return false;
  }

  const [{ getPolarClient }, { reversePolarProductId }] = await Promise.all([
    import("@/lib/billing/polar-client"),
    import("@/lib/billing/polar-products"),
  ]);

  const polar = getPolarClient();

  try {
    const page = await polar.subscriptions.list({
      external_customer_id: businessId,
      active: true,
      limit: 1,
    });

    const subscription = page.items[0];

    if (!subscription || subscription.status !== "active") {
      return false;
    }

    const mapping = reversePolarProductId(subscription.product_id);

    if (!mapping) {
      return false;
    }

    await activateSubscription({
      businessId,
      plan: mapping.plan,
      provider: "polar",
      currency: normalizeBillingCurrency(subscription.currency),
      providerCustomerId: subscription.customer_id,
      providerSubscriptionId: subscription.id,
      providerCheckoutId: subscription.checkout_id ?? null,
      currentPeriodStart: subscription.current_period_start
        ? new Date(subscription.current_period_start)
        : null,
      currentPeriodEnd: subscription.current_period_end
        ? new Date(subscription.current_period_end)
        : null,
      // Respect webhook ordering: Polar's `modified_at` is the
      // subscription's own occurrence timestamp, so a slow post-checkout
      // sync cannot roll back a newer webhook write.
      providerEventAt: subscription.modified_at
        ? new Date(subscription.modified_at)
        : null,
    });

    return mapping.plan;
  } catch (error) {
    console.error("[billing] Failed to sync subscription from Polar:", error);
    return false;
  }
}

