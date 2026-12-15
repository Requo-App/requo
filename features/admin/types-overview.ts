/** Admin overview metrics, recent activity, and billing-activity types. */
/**
 * Admin console domain types.
 *
 * Row shapes and detail shapes for the admin read queries. Keeps the
 * type surface colocated with the feature so `features/admin/queries.ts`,
 * `features/admin/components/**`, and `features/admin/mutations.ts` can
 * share them without reaching into schemas.
 */

import type { InquiryStatus } from "@/features/inquiries/types";
import type { QuoteStatus } from "@/features/quotes/types";
import type { EmailOutboxStatus } from "@/lib/db/schema/email";
import type {
  BillingProvider,
  SubscriptionStatus,
} from "@/lib/billing/types";
import type { PlanTier } from "@/lib/plans/plans";

/** Minimal row shape rendered by `AdminUsersTable`. */
import type {
  AdminStatusBreakdown,
  AdminSubscriptionDetail,
} from "./types-users";
/** Inquiry pipeline across every business, excluding soft-deleted rows. */
export type AdminOverviewInquiries = AdminStatusBreakdown<InquiryStatus>;

/** Quote pipeline across every business, excluding soft-deleted rows. */
export type AdminOverviewQuotes = AdminStatusBreakdown<QuoteStatus>;

/** Transactional email throughput for the trailing 24-hour and 7-day windows. */
export type AdminOverviewEmail = {
  last24h: AdminStatusBreakdown<EmailOutboxStatus>;
  last7d: AdminStatusBreakdown<EmailOutboxStatus>;
};

/** AI spend and reliability for the trailing 24 hours. */
export type AdminOverviewAi = {
  calls: number;
  errors: number;
  totalTokens: number;
  /**
   * Sum of `estimated_cost_cents` over the window. Only priced rows
   * contribute — read `unpricedCalls` before presenting this as the true
   * spend, because an unpriced model silently contributes zero.
   */
  estimatedCostCents: number;
  /** Calls whose model had no price entry in the catalog. */
  unpricedCalls: number;
  cacheHits: number;
  /** Null when no call was recorded in the window. */
  averageLatencyMs: number | null;
};

/** Every aggregate the Overview page renders. */
export type AdminOverviewMetrics = {
  inquiries: AdminOverviewInquiries;
  quotes: AdminOverviewQuotes;
  email: AdminOverviewEmail;
  ai: AdminOverviewAi;
};

/** Which product surface produced a row in the Overview activity feed. */
export type AdminRecentActivityKind = "audit" | "inquiry" | "quote" | "email";
/**
 * One merged row of the Overview activity feed.
 *
 * The feed is assembled from four unrelated tables, so each item carries a
 * pre-formatted `title`/`subtitle` and its own deep link rather than exposing
 * a union of row shapes to the UI.
 */
export type AdminRecentActivityItem = {
  /** Source row id — unique across the feed because kinds are namespaced in. */
  id: string;
  kind: AdminRecentActivityKind;
  title: string;
  subtitle: string | null;
  occurredAt: Date;
  /** Admin-console deep link, or null when the row has no detail page yet. */
  href: string | null;
};

/* ── Billing ─────────────────────────────────────────────────────────────── */

/**
 * Complete billing picture for one user.
 *
 * `subscription` is the full `business_subscriptions` row for the user's
 * owned business (or null when they have no paid subscription) — it already
 * carries the recent payment attempts and billing events, so the billing
 * panel has everything from this single payload.
 */
export type AdminUserBillingActivity = {
  subscription: AdminSubscriptionDetail | null;
};

/** Compact `business_subscriptions` row for the business billing section. */
export type AdminBusinessSubscriptionSummary = {
  id: string;
  plan: string;
  status: SubscriptionStatus;
  provider: BillingProvider;
  currentPeriodEnd: Date | null;
  canceledAt: Date | null;
};

/**
 * Billing picture for one business.
 *
 * Billing is business-scoped: `business_subscriptions` is authoritative
 * and `businesses.plan` is the denormalized read cache the product
 * enforces. `account_subscriptions` is legacy and intentionally absent
 * here — it must never render on the business page.
 */
export type AdminBusinessBilling = {
  businessId: string;
  /** Denormalized read cache on `businesses` — what the product enforces. */
  plan: PlanTier;
  /** The business-scoped subscription row, or null when on the free plan. */
  subscription: AdminBusinessSubscriptionSummary | null;
};

