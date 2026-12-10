/** Admin manual plan override action (user-keyed, zero callers today — preserved from the billing split). */
"use server";

import { and, desc, eq, isNull, sql } from "drizzle-orm";

import { requireAdminUser } from "@/features/admin/access";
import {
  adminManualPlanOverrideSchema,
  type AdminManualPlanOverrideInput,
} from "@/features/admin/schemas";
import type { AdminActionResult } from "@/features/admin/types";
import { getUserSafeErrorMessage } from "@/lib/action-state";
import {
  activateSubscription,
  getBusinessSubscription,
} from "@/lib/billing/subscription-service";
import type { BillingCurrency, BillingProvider } from "@/lib/billing/types";
import { db } from "@/lib/db/client";
import {
  businessSubscriptions,
  businesses,
  user,
} from "@/lib/db/schema";
import type { PlanTier } from "@/lib/plans/plans";

import { mapZodFieldErrors, resolveAuditContext, processConfirmToken, fanOutAccountAuditLog } from "./mutations-shared";
import {
  DEFAULT_OVERRIDE_CURRENCY,
  DEFAULT_OVERRIDE_PROVIDER,
  recordSubscriptionOverrideAudit,
  revalidateSubscriptionAdminTags,
} from "./mutations-billing-shared";

/**
 * Manually override a user's subscription plan (Req 7.1). Routes the
 * change through `lib/billing/subscription-service.ts#activateSubscription`
 * so the business subscription and the denormalized `businesses.plan`
 * value stay in sync (Property 12).
 *
 * The action is user-keyed for the admin UI, but billing is business-scoped:
 * it selects the non-deleted owned business with the newest subscription,
 * falling back to the newest non-deleted owned business if none has a
 * subscription. No direct writes to `account_subscriptions`.
 *
 * Self-target guard intentionally omitted: the destructive-action
 * self-rejection guard (Req 4.6) only covers actions that remove
 * access. Plan overrides are not on that list and an admin may
 * legitimately need to comp themselves; `design.md` does not
 * require rejecting self-target here.
 */
export async function manualPlanOverrideAction(
  input: AdminManualPlanOverrideInput,
): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminManualPlanOverrideSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "We couldn't verify that request. Refresh and try again.",
      fieldErrors: mapZodFieldErrors(parsed.error.issues),
    };
  }

  const { userId, plan, reason, confirmToken } = parsed.data;

  const tokenResult = await processConfirmToken(
    auditContext,
    confirmToken,
    "subscription.manual_plan_override",
    userId,
    "subscription",
  );
  if (!tokenResult.ok) {
    return tokenResult;
  }

  // Confirm the target user exists so we surface a clean "no such
  // user" message instead of letting the service throw a foreign-key
  // error. The subscription row itself may not exist — in that case
  // `activateSubscription` upserts, which is the behavior we want.
  const [targetUser] = await db
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  if (!targetUser) {
    return { ok: false, error: "That user no longer exists." };
  }

  const [targetBusiness] = await db
    .select({ id: businesses.id })
    .from(businesses)
    .leftJoin(
      businessSubscriptions,
      eq(businessSubscriptions.businessId, businesses.id),
    )
    .where(
      and(eq(businesses.ownerUserId, userId), isNull(businesses.deletedAt)),
    )
    // Match the subscription shown by the admin detail/activity queries.
    .orderBy(
      sql`${businessSubscriptions.createdAt} desc nulls last`,
      desc(businessSubscriptions.id),
      desc(businesses.createdAt),
    )
    .limit(1);

  if (!targetBusiness) {
    return { ok: false, error: "That user has no businesses to bill." };
  }

  // Pull provider/currency from the business's existing subscription row
  // when one exists so the override doesn't silently flip providers (e.g.,
  // Polar→another). When there is no row yet, fall back to the defaults.
  const existing = await getBusinessSubscription(targetBusiness.id);
  const previousPlan: PlanTier | null = existing
    ? (existing.plan as PlanTier)
    : null;
  const provider: BillingProvider =
    existing?.billingProvider ?? DEFAULT_OVERRIDE_PROVIDER;
  const currency: BillingCurrency =
    existing?.billingCurrency ?? DEFAULT_OVERRIDE_CURRENCY;

  // Service call happens BEFORE the audit write so a service error
  // aborts before we've touched `admin_audit_logs`. See the module
  // comment on the transaction boundary tradeoff.
  try {
    await activateSubscription({
      businessId: targetBusiness.id,
      plan,
      provider,
      currency,
      status: "active",
    });
  } catch (error) {
    console.error(
      "Subscription service rejected manual plan override.",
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

  // Audit after success. A failure here leaves the subscription
  // mutated without a matching admin audit row — we log aggressively
  // so operations can backfill. This is the documented tradeoff
  // (see module comment) because the subscription service owns its
  // own write path and cannot participate in our Drizzle tx.
  try {
    await recordSubscriptionOverrideAudit(
      auditContext,
      "subscription.manual_plan_override",
      existing?.id ?? userId,
      {
        targetUserId: userId,
        targetEmail: targetUser.email,
        previousPlan,
        nextPlan: plan,
        provider,
        currency,
        reason: reason ?? null,
      },
    );
  } catch (error) {
    console.error(
      "Failed to write admin audit row after subscription plan override. " +
        "The subscription was updated but the admin audit trail is incomplete. " +
        "Backfill may be required.",
      error,
    );
    return {
      ok: false,
      error: "Couldn't record this action. No changes were made.",
    };
  }

  await fanOutAccountAuditLog(
    userId,
    "subscription.plan_changed",
    admin,
    {
      accountEmail: targetUser.email,
      previousPlan,
      nextPlan: plan,
      provider,
      reason: reason ?? null,
    },
  );

  revalidateSubscriptionAdminTags();

  return {
    ok: true,
    message: previousPlan
      ? `Updated ${targetUser.email} from ${previousPlan} to ${plan}.`
      : `Set ${targetUser.email} to ${plan}.`,
  };
}

/* ──────────────────────────────────────────────────────────────────────────
 * Business subscription mutations (business-scoped)
 *
 * Unlike the legacy user-keyed overrides above (which resolve the
 * owner's first business), these act on one explicit `businessId` via
 * the subscription service — the same write path as checkout and
 * webhooks, so `business_subscriptions` and the `businesses.plan`
 * cache stay in sync. No `account_subscriptions` involvement.
 * ────────────────────────────────────────────────────────────────────── */
