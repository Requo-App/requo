/** Admin plan-tier override action. */
"use server";

import { requireAdminUser } from "@/features/admin/access";
import {
  adminOverridePlanTierSchema,
  type AdminOverridePlanTierInput,
} from "@/features/admin/schemas";
import type { AdminActionResult } from "@/features/admin/types";
import { getUserSafeErrorMessage } from "@/lib/action-state";
import {
  activateSubscription,
  getBusinessSubscription,
} from "@/lib/billing/subscription-service";
import type { BillingCurrency, BillingProvider } from "@/lib/billing/types";
import type { PlanTier } from "@/lib/plans/plans";

import { mapZodFieldErrors, resolveAuditContext, processConfirmToken } from "./mutations-shared";
import { loadTargetBusinessSummary } from "./mutations-businesses";
import {
  DEFAULT_OVERRIDE_CURRENCY,
  DEFAULT_OVERRIDE_PROVIDER,
  recordSubscriptionOverrideAudit,
  revalidateSubscriptionAdminTags,
} from "./mutations-billing-shared";

/**
 * Manually set a business's plan. Upserts the `business_subscriptions`
 * row (free businesses have none) and syncs the `businesses.plan`
 * cache through the service. Provider/currency carry over from the
 * existing row so the override never silently flips providers.
 */
export async function overridePlanTierAction(
  input: AdminOverridePlanTierInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminOverridePlanTierSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { businessId, plan, reason, confirmToken } = parsed.data;

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "subscription.manual_plan_override",
    businessId,
    "business",
  );
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const target = await loadTargetBusinessSummary(businessId);
  if (!target) {
    return { ok: false, error: "That business no longer exists." };
  }

  const existing = await getBusinessSubscription(businessId);
  const previousPlan: PlanTier | null = existing
    ? (existing.plan as PlanTier)
    : null;
  const provider: BillingProvider =
    existing?.billingProvider ?? DEFAULT_OVERRIDE_PROVIDER;
  const currency: BillingCurrency =
    existing?.billingCurrency ?? DEFAULT_OVERRIDE_CURRENCY;

  try {
    await activateSubscription({
      businessId,
      plan,
      provider,
      currency,
      status: "active",
    });
  } catch (error) {
    console.error(
      "Subscription service rejected business plan override.",
      error,
    );
    return {
      ok: false,
      error: getUserSafeErrorMessage(
        error,
        "Couldn't update this subscription.",
      ),
    };
  }

  try {
    await recordSubscriptionOverrideAudit(
      auditContext,
      "subscription.manual_plan_override",
      existing?.id ?? businessId,
      {
        targetBusinessId: businessId,
        businessName: target.name,
        businessSlug: target.slug,
        previousPlan,
        nextPlan: plan,
        provider,
        currency,
        reason: reason ?? null,
      },
      "business",
    );
  } catch (error) {
    console.error(
      "Failed to write admin audit row after business plan override. " +
        "The subscription was updated but the admin audit trail is incomplete. " +
        "Backfill may be required.",
      error,
    );
    return {
      ok: false,
      error: "Couldn't record this action. No changes were made.",
    };
  }

  revalidateSubscriptionAdminTags();

  return {
    ok: true,
    message: previousPlan
      ? `Updated ${target.name} from ${previousPlan} to ${plan}.`
      : `Set ${target.name} to ${plan}.`,
  };
}
