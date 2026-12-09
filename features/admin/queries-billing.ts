/**
 * Admin billing queries: subscription base-row selection and detail assembly for users and businesses.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  and,
  desc,
  eq,
  isNull,
  type SQL,
} from "drizzle-orm";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import type {
  AdminBusinessBilling,
  AdminSubscriptionBillingEvent,
  AdminSubscriptionDetail,
  AdminSubscriptionPaymentAttempt,
  AdminUserBillingActivity,
} from "@/features/admin/types";
import { db } from "@/lib/db/client";
import {
  billingEvents,
  businesses,
  businessSubscriptions,
  paymentAttempts,
  user,
} from "@/lib/db/schema";
import type {
  BillingCurrency,
  BillingProvider,
  PaymentAttemptStatus,
  SubscriptionStatus,
} from "@/lib/billing/types";

/* ── Subscriptions ───────────────────────────────────────────────────────── */

/**
 * Paginated list of account subscriptions for `/admin/subscriptions`.
 *
 * Accepts optional `status` and `provider` filters (Req 6.3).
 */

/**
 * Base `business_subscriptions` row (joined to its owner) shared by
 * every subscription-detail query.
 *
 * The `WHERE` clause is the only thing that differs between "by id", "by
 * user", and the business-billing lookup, so it is a parameter rather than
 * three near-identical selects.
 */
async function selectAdminSubscriptionBaseRow(where: SQL) {
  const [row] = await db
    .select({
      id: businessSubscriptions.id,
      businessId: businessSubscriptions.businessId,
      businessName: businesses.name,
      userId: businesses.ownerUserId,
      ownerEmail: user.email,
      plan: businessSubscriptions.plan,
      status: businessSubscriptions.status,
      provider: businessSubscriptions.billingProvider,
      billingCurrency: businessSubscriptions.billingCurrency,
      providerCustomerId: businessSubscriptions.providerCustomerId,
      providerSubscriptionId: businessSubscriptions.providerSubscriptionId,
      providerCheckoutId: businessSubscriptions.providerCheckoutId,
      paymentMethod: businessSubscriptions.paymentMethod,
      currentPeriodStart: businessSubscriptions.currentPeriodStart,
      currentPeriodEnd: businessSubscriptions.currentPeriodEnd,
      canceledAt: businessSubscriptions.canceledAt,
      trialEndsAt: businessSubscriptions.trialEndsAt,
      createdAt: businessSubscriptions.createdAt,
      updatedAt: businessSubscriptions.updatedAt,
    })
    .from(businessSubscriptions)
    .innerJoin(
      businesses,
      eq(businesses.id, businessSubscriptions.businessId),
    )
    .innerJoin(user, eq(user.id, businesses.ownerUserId))
    .where(where)
    .orderBy(desc(businessSubscriptions.createdAt), desc(businessSubscriptions.id))
    .limit(1);

  return row ?? null;
}

type AdminSubscriptionBaseRow = NonNullable<
  Awaited<ReturnType<typeof selectAdminSubscriptionBaseRow>>
>;

/**
 * Assemble the full detail payload from a base row.
 *
 * Recent payments and billing events are business-scoped (via
 * `payment_attempts_business_id_idx` / `billing_events_business_id_idx`),
 * newest first, capped at 10 each.
 */
async function assembleAdminSubscriptionDetail(
  row: AdminSubscriptionBaseRow,
): Promise<AdminSubscriptionDetail> {
  const [paymentRows, billingEventRows] = await Promise.all([
    db
      .select({
        id: paymentAttempts.id,
        plan: paymentAttempts.plan,
        provider: paymentAttempts.provider,
        providerPaymentId: paymentAttempts.providerPaymentId,
        amount: paymentAttempts.amount,
        currency: paymentAttempts.currency,
        status: paymentAttempts.status,
        createdAt: paymentAttempts.createdAt,
      })
      .from(paymentAttempts)
      .where(eq(paymentAttempts.businessId, row.businessId))
      .orderBy(desc(paymentAttempts.createdAt), desc(paymentAttempts.id))
      .limit(10),
    db
      .select({
        id: billingEvents.id,
        providerEventId: billingEvents.providerEventId,
        provider: billingEvents.provider,
        eventType: billingEvents.eventType,
        processedAt: billingEvents.processedAt,
        createdAt: billingEvents.createdAt,
      })
      .from(billingEvents)
      .where(eq(billingEvents.businessId, row.businessId))
      .orderBy(desc(billingEvents.createdAt), desc(billingEvents.id))
      .limit(10),
  ]);

  const recentPaymentAttempts: AdminSubscriptionPaymentAttempt[] =
    paymentRows.map((attempt) => ({
      id: attempt.id,
      plan: attempt.plan,
      provider: attempt.provider as BillingProvider,
      providerPaymentId: attempt.providerPaymentId,
      amount: attempt.amount,
      currency: attempt.currency as BillingCurrency,
      status: attempt.status as PaymentAttemptStatus,
      createdAt: attempt.createdAt,
    }));

  const recentBillingEvents: AdminSubscriptionBillingEvent[] =
    billingEventRows.map((event) => ({
      id: event.id,
      providerEventId: event.providerEventId,
      provider: event.provider as BillingProvider,
      eventType: event.eventType,
      processedAt: event.processedAt,
      createdAt: event.createdAt,
    }));

  return {
    id: row.id,
    businessId: row.businessId,
    businessName: row.businessName,
    userId: row.userId,
    ownerEmail: row.ownerEmail,
    plan: row.plan,
    status: row.status,
    provider: row.provider,
    billingCurrency: row.billingCurrency,
    providerCustomerId: row.providerCustomerId,
    providerSubscriptionId: row.providerSubscriptionId,
    providerCheckoutId: row.providerCheckoutId,
    paymentMethod: row.paymentMethod,
    currentPeriodStart: row.currentPeriodStart,
    currentPeriodEnd: row.currentPeriodEnd,
    canceledAt: row.canceledAt,
    trialEndsAt: row.trialEndsAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    recentPaymentAttempts,
    recentBillingEvents,
  };
}

/** Detail payload for `/admin/subscriptions/[subscriptionId]`. */

/**
 * Complete billing picture for `/admin/users/[userId]`.
 *
 * Resolves the subscription for a business the target user owns and
 * assembles the same full detail the subscription page used to render —
 * details grid, recent payment attempts, recent billing events. Users
 * without a business subscription are implicitly on the free plan, so
 * `subscription` is null rather than an error.
 */
export const getAdminUserBillingActivity = cache(
  async (userId: string): Promise<AdminUserBillingActivity> => {
    await requireAdminUser();

    const row = await selectAdminSubscriptionBaseRow(
      and(eq(businesses.ownerUserId, userId), isNull(businesses.deletedAt))!,
    );

    return {
      subscription: row ? await assembleAdminSubscriptionDetail(row) : null,
    };
  },
);

/**
 * Billing picture for `/admin/businesses/[businessId]`.
 *
 * Business-scoped only: the `businesses.plan` read cache plus the
 * authoritative `business_subscriptions` row. The legacy
 * `account_subscriptions` table is intentionally not read here.
 */
export const getAdminBusinessBilling = cache(
  async (businessId: string): Promise<AdminBusinessBilling | null> => {
    await requireAdminUser();

    const [businessRow] = await db
      .select({
        id: businesses.id,
        plan: businesses.plan,
      })
      .from(businesses)
      .where(eq(businesses.id, businessId))
      .limit(1);

    if (!businessRow) {
      return null;
    }

    const [businessSubscriptionRow] = await db
      .select({
        id: businessSubscriptions.id,
        plan: businessSubscriptions.plan,
        status: businessSubscriptions.status,
        provider: businessSubscriptions.billingProvider,
        currentPeriodEnd: businessSubscriptions.currentPeriodEnd,
        canceledAt: businessSubscriptions.canceledAt,
      })
      .from(businessSubscriptions)
      .where(eq(businessSubscriptions.businessId, businessId))
      .limit(1);

    return {
      businessId: businessRow.id,
      plan: businessRow.plan,
      subscription: businessSubscriptionRow
        ? {
            id: businessSubscriptionRow.id,
            plan: businessSubscriptionRow.plan,
            status: businessSubscriptionRow.status as SubscriptionStatus,
            provider: businessSubscriptionRow.provider as BillingProvider,
            currentPeriodEnd: businessSubscriptionRow.currentPeriodEnd,
            canceledAt: businessSubscriptionRow.canceledAt,
          }
        : null,
    };
  },
);
