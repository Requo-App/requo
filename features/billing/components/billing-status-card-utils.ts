"use client";

/** Shared types and helpers for the billing status card: plan usage shape, date/payment formatting, status config. */

/**
 * Billing settings sections for business settings.
 *
 * Stacked reference-style layout: subscription summary, credits usage,
 * billing management (Polar customer portal), and cancellation.
 * Subscription changes (upgrade, payment method, cancel, refund) all happen
 * in the Polar customer portal; this UI summarizes state and deep-links there.
 */

import type { BusinessBillingOverview } from "@/features/billing/types";

export type BillingPlanUsage = {
  aiCredits: { used: number; limit: number };
  /** Requo quote and invoice emails sent in the current month. */
  emailsSent: number;
  /** Automatic follow-up emails sent in the current month. */
  autoFollowUpEmailsSent: number;
};

export type BillingStatusCardProps = {
  billing: BusinessBillingOverview;
  planUsage: BillingPlanUsage;
  /** Owners can change the plan; managers/staff get a read-only view. */
  canManageBilling: boolean;
};

/* ── Helpers ────────────────────────────────────────────────────────────── */

export function formatBillingDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function getPaymentMethodDisplay(provider: string, method?: string | null) {
  if (!method) return "Credit or debit card";

  switch (method.toLowerCase()) {
    case "visa":
      return "Visa";
    case "mastercard":
      return "Mastercard";
    case "paypal":
      return "PayPal";
    case "qr ph":
    case "qrph":
      return "QR Ph";
    case "apple_pay":
      return "Apple Pay";
    case "google_pay":
      return "Google Pay";
    case "amex":
      return "American Express";
    case "discover":
      return "Discover";
    case "diners_club":
      return "Diners Club";
    case "jcb":
      return "JCB";
    case "unionpay":
      return "UnionPay";
    case "card":
      return "Credit Card";
    default:
      return method.charAt(0).toUpperCase() + method.slice(1);
  }
}

/* ── Status badge ─────────────────────────────────────────────────────────── */

export const statusConfig: Record<
  string,
  { label: string; variant: "secondary" | "destructive" | "outline" }
> = {
  trialing: { label: "Trial", variant: "secondary" },
  active: { label: "Active", variant: "secondary" },
  canceled: { label: "Canceling", variant: "outline" },
  past_due: { label: "Past due", variant: "destructive" },
  paused: { label: "Paused", variant: "outline" },
  pending: { label: "Pending", variant: "outline" },
  expired: { label: "Expired", variant: "outline" },
  incomplete: { label: "Incomplete", variant: "outline" },
};
