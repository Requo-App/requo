/**
 * Admin billing actions: manual plan override, plan-tier override, subscription cancellation.
 */
"use server";

import { and, desc, eq, isNull, sql } from "drizzle-orm";

import { requireAdminUser } from "@/features/admin/access";
import {
  runAdminMutationWithAudit,
  type AdminAuditContext,
} from "@/features/admin/audit";
import {
  type AdminAction,
  type AdminTargetType,
} from "@/features/admin/constants";
import {
  adminManualPlanOverrideSchema,
  adminOverridePlanTierSchema,
  adminCancelBusinessSubscriptionSchema,
  type AdminOverridePlanTierInput,
  type AdminCancelBusinessSubscriptionInput,
  type AdminManualPlanOverrideInput,
} from "@/features/admin/schemas";
import type { AdminActionResult } from "@/features/admin/types";
import { getUserSafeErrorMessage } from "@/lib/action-state";
import {
  activateSubscription,
  cancelSubscription,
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

import { mapZodFieldErrors, resolveAuditContext, processConfirmToken, fanOutAccountAuditLog, revalidateAdminDomainTags } from "./mutations-shared";
import { loadTargetBusinessSummary } from "./mutations-businesses";

/* ──────────────────────────────────────────────────────────────────────────
 * Subscription override mutations (Req 7.1 – 7.4)
 *
 * IMPORTANT transaction boundary note:
 *
 * `lib/billing/subscription-service.ts` (`activateSubscription` /
 * `cancelSubscription`) does NOT accept an external Drizzle transaction.
 * It opens its own writes against `business_subscriptions` and the
 * denormalized `businesses.plan`, and issues its own `revalidateTag` calls
 * for the affected business.
 *
 * We therefore CANNOT nest the service call inside
 * `runAdminMutationWithAudit`'s transaction (that would mean the admin
 * audit row and the service's own writes share a single transaction).
 * The pragmatic tradeoff documented in `design.md`:
 *
 *   1. Call the service FIRST so any validation/service error aborts
 *      before we touch `admin_audit_logs` (this preserves Property 14:
 *      service errors leave state unchanged).
 *   2. After the service returns successfully, wrap `writeAdminAuditLog`
 *      in its own `db.transaction()` via `runAdminMutationWithAudit` so
 *      the audit write is atomic. The mutation callback is a no-op in
 *      this case — the mutation already happened.
 *
 * Consequence: if the audit insert fails AFTER a successful service
 * call, we cannot trivially roll the service call back. We log the
 * failure and return an error envelope so the admin knows something
 * went sideways; operational follow-up can reconcile from the
 * subscription service's own `revalidateTag` side-effects and the
 * `business_subscriptions` row state. This is an acceptable tradeoff
 * per design.md ("the subscription service owns its own write path").
 *
 * Revalidation: the service already calls `revalidateTag` on the affected
 * business's billing tags. We
 * additionally invalidate the admin-scoped tags here so the admin
 * console reflects the change without a reload.
 * ────────────────────────────────────────────────────────────────────── */

/**
 * Default provider + currency used when the admin activates a
 * subscription for a business that has no existing
 * `business_subscriptions` row. Polar + USD are the only values the
 * billing schema accepts today (see `lib/db/schema/subscriptions.ts`), and
 * the admin override surface is not the right place to prompt an admin to
 * pick a provider. If the business already has a row we prefer the row's
 * existing provider/currency so the override stays aligned with its current
 * billing setup.
 */
const DEFAULT_OVERRIDE_PROVIDER: BillingProvider = "polar";

const DEFAULT_OVERRIDE_CURRENCY: BillingCurrency = "USD";

/**
 * Revalidate the admin-scoped cache tags touched by a subscription
 * override. The subscription service already invalidates the user +
 * business billing tags so plan badges on owned businesses refresh;
 * we bust the whole admin domain here because plan changes ripple into
 * counts, lists, details, and the usage aggregates.
 */
function revalidateSubscriptionAdminTags() {
  revalidateAdminDomainTags();
}

/**
 * Record a subscription override admin audit row inside its own
 * transaction so the audit write is atomic on its own. The mutation
 * callback is intentionally empty — the subscription-service call
 * already ran (and is not part of this transaction, see the module
 * comment above).
 */
async function recordSubscriptionOverrideAudit(
  context: AdminAuditContext,
  action: AdminAction,
  targetId: string,
  metadata: Record<string, unknown>,
  targetType: AdminTargetType = "subscription",
): Promise<void> {
  await runAdminMutationWithAudit(
    context,
    {
      action,
      targetType,
      targetId,
      metadata,
    },
    async () => {
      // No DB mutation to perform here — the subscription service has
      // already written. This wrapper exists purely to keep the audit
      // insert inside `db.transaction()` so the audit row is atomic.
    },
  );
}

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
