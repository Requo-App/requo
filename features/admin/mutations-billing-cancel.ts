/** Admin cancel-subscription action. */
"use server";

import { requireAdminUser } from "@/features/admin/access";
import {
  adminCancelBusinessSubscriptionSchema,
  type AdminCancelBusinessSubscriptionInput,
} from "@/features/admin/schemas";
import type { AdminActionResult } from "@/features/admin/types";
import { getUserSafeErrorMessage } from "@/lib/action-state";
import {
  cancelSubscription,
  getBusinessSubscription,
} from "@/lib/billing/subscription-service";

import { mapZodFieldErrors, resolveAuditContext, processConfirmToken } from "./mutations-shared";
import { loadTargetBusinessSummary } from "./mutations-businesses";
import {
  recordSubscriptionOverrideAudit,
  revalidateSubscriptionAdminTags,
} from "./mutations-billing-shared";

/**
 * Cancel a business's subscription. Keeps paid access until
 * `currentPeriodEnd` per the service contract, then the plan
 * resolves back to free.
 */
export async function cancelBusinessSubscriptionAction(
  input: AdminCancelBusinessSubscriptionInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminCancelBusinessSubscriptionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { businessId, reason, confirmToken } = parsed.data;

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "subscription.force_cancel",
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
  if (!existing) {
    return { ok: false, error: "That business has no subscription to cancel." };
  }
  if (existing.status === "canceled" || existing.status === "expired") {
    return { ok: false, error: "That subscription is already canceled." };
  }

  try {
    const updated = await cancelSubscription(businessId);
    if (!updated) {
      return { ok: false, error: "That subscription no longer exists." };
    }
  } catch (error) {
    console.error(
      "Subscription service rejected business subscription cancel.",
      error,
    );
    return {
      ok: false,
      error: getUserSafeErrorMessage(
        error,
        "Couldn't cancel this subscription.",
      ),
    };
  }

  try {
    await recordSubscriptionOverrideAudit(
      auditContext,
      "subscription.force_cancel",
      existing.id,
      {
        targetBusinessId: businessId,
        businessName: target.name,
        businessSlug: target.slug,
        previousPlan: existing.plan,
        provider: existing.billingProvider,
        reason: reason ?? null,
      },
      "business",
    );
  } catch (error) {
    console.error(
      "Failed to write admin audit row after business subscription cancel. " +
        "The subscription was canceled but the admin audit trail is " +
        "incomplete. Backfill may be required.",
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
    message: `Canceled ${target.name}'s subscription.`,
  };
}

