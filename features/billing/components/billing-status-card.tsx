"use client";

/**
 * Billing settings sections for business settings.
 *
 * Stacked reference-style layout: subscription summary, credits usage,
 * billing management (Polar customer portal), and cancellation.
 * Subscription changes (upgrade, payment method, cancel, refund) all happen
 * in the Polar customer portal; this UI summarizes state and deep-links there.
 */

import { useState } from "react";

import { getPlanPriceLabel } from "@/lib/billing/plans";
import { isPaidPlan } from "@/lib/billing/paymongo-eligibility";
import type { PaidPlan } from "@/lib/billing/types";
import { planMeta } from "@/lib/plans";
import { getUsageLimit } from "@/lib/plans/usage-limits";

import { CreditsDialog, CreditsSection } from "./billing-status-card-credits";
import { BillingPortalSections } from "./billing-status-card-portal";
import { SubscriptionSection } from "./billing-status-card-subscription";
import {
  formatBillingDate,
  type BillingStatusCardProps,
} from "./billing-status-card-utils";

export function BillingStatusCard({
  billing,
  planUsage,
  canManageBilling,
}: BillingStatusCardProps) {
  const { subscription, currentPlan, userId, businessId, businessSlug } =
    billing;

  const isFreePlan = currentPlan === "free";
  const isTrialing =
    subscription?.status === "trialing" && currentPlan === "pro";
  // Before the daily expiry cron flips the row, an ended trial still has the
  // `trialing` status while the effective plan is already Free.
  const isLapsedTrial =
    subscription?.status === "trialing" && !isTrialing;
  const hasActiveSubscription =
    subscription &&
    (subscription.status === "active" || subscription.status === "past_due");
  const hasPendingSubscription =
    subscription && subscription.status === "pending";
  const hasPausedSubscription =
    subscription && subscription.status === "paused";
  const hasCanceledSubscription =
    subscription && subscription.status === "canceled";
  const hasSubscription =
    isTrialing ||
    hasActiveSubscription ||
    hasPendingSubscription ||
    hasPausedSubscription ||
    hasCanceledSubscription;
  const isPrepaid = subscription?.provider === "paymongo";
  // A prepaid row keeps the paid plan it was bought for after the term ends,
  // while the effective plan has already dropped to Free. Name the plan the
  // owner is renewing, not the one they temporarily lost.
  const prepaidPlanLabel =
    subscription && isPaidPlan(subscription.plan)
      ? planMeta[subscription.plan].label
      : planMeta[currentPlan].label;
  const prepaidRenewalPlan =
    isPrepaid && billing.qrPh.renewablePlan
      ? billing.qrPh.renewablePlan
      : null;
  const canManageInPortal =
    !isTrialing &&
    !isPrepaid &&
    Boolean(hasSubscription) &&
    !!subscription?.providerCustomerId;

  const [creditsDialogOpen, setCreditsDialogOpen] = useState(false);

  const renewalDate = isTrialing || isLapsedTrial
    ? (subscription?.trialEndsAt ?? subscription?.currentPeriodEnd ?? null)
    : (subscription?.currentPeriodEnd ?? null);
  const isPrepaidExpired =
    isPrepaid && renewalDate !== null && renewalDate <= new Date();
  const currency = billing.billingCurrency;
  const priceLabel = isFreePlan
    ? "Free"
    : getPlanPriceLabel(currentPlan as PaidPlan, currency, "monthly");
  const emailsLimit = getUsageLimit(currentPlan, "requoDocumentEmailsPerMonth");
  const autoFollowUpEmailsLimit = getUsageLimit(
    currentPlan,
    "autoFollowUpEmailsPerMonth",
  );
  const portalHref = `/api/billing/polar/customer-portal?businessId=${encodeURIComponent(
    businessId,
  )}&businessSlug=${encodeURIComponent(businessSlug)}`;

  let subscriptionLine: string;
  if (isLapsedTrial) {
    subscriptionLine = renewalDate
      ? `Your Pro trial ended ${formatBillingDate(renewalDate)}. The business is now on Free and your data stays available.`
      : "Your Pro trial has ended. The business is now on Free and your data stays available.";
  } else if (isTrialing && renewalDate) {
    subscriptionLine = `Your Pro trial ends ${formatBillingDate(renewalDate)}. Choose a plan to keep Pro features; otherwise the business moves to Free and your data stays available.`;
  } else if (isPrepaid && renewalDate) {
    subscriptionLine = isPrepaidExpired
      ? `Your prepaid term ended ${formatBillingDate(renewalDate)}. Renew with QR Ph to restore ${prepaidPlanLabel} features.`
      : `Prepaid with QR Ph until ${formatBillingDate(renewalDate)}. QR Ph payments don't renew automatically; renew before then to keep ${prepaidPlanLabel}.`;
  } else if (isPrepaid) {
    subscriptionLine =
      "This business was paid with QR Ph. QR Ph payments are one-time and don't renew automatically.";
  } else if (
    subscription?.canceledAt &&
    (subscription.status === "active" ||
      subscription.status === "canceled") &&
    renewalDate
  ) {
    subscriptionLine = `Access until ${formatBillingDate(renewalDate)}. Your business returns to the Free plan after that.`;
  } else if (subscription?.status === "past_due") {
    subscriptionLine =
      "Your last payment failed. Update your payment method to keep your plan.";
  } else if (hasPausedSubscription) {
    subscriptionLine =
      "Your subscription is paused. Resume it from the billing portal to restore your plan.";
  } else if (hasActiveSubscription && renewalDate) {
    subscriptionLine = `Next charge ${formatBillingDate(renewalDate)}.`;
  } else if (hasPendingSubscription) {
    subscriptionLine = renewalDate
      ? `Starts ${formatBillingDate(renewalDate)}.`
      : "Your subscription is being set up.";
  } else {
    subscriptionLine = planMeta[currentPlan].description;
  }

  return (
    <div className="flex flex-col gap-8">
      <SubscriptionSection
        subscriptionLine={subscriptionLine}
        canManageBilling={canManageBilling}
        subscription={subscription}
        currentPlan={currentPlan}
        currency={currency}
        billing={billing}
        userId={userId}
        businessId={businessId}
        businessSlug={businessSlug}
        prepaidRenewalPlan={prepaidRenewalPlan}
        renewalDate={renewalDate}
        priceLabel={priceLabel}
        emailsLimit={emailsLimit}
      />
      <CreditsSection
        planUsage={planUsage}
        canManageBilling={canManageBilling}
        canManageInPortal={canManageInPortal}
        portalHref={portalHref}
        currentPlan={currentPlan}
        currency={currency}
        billing={billing}
        userId={userId}
        businessId={businessId}
        businessSlug={businessSlug}
        emailsLimit={emailsLimit}
        autoFollowUpEmailsLimit={autoFollowUpEmailsLimit}
        setCreditsDialogOpen={setCreditsDialogOpen}
      />
      <BillingPortalSections
        canManageBilling={canManageBilling}
        canManageInPortal={canManageInPortal}
        isPrepaid={isPrepaid}
        isPrepaidExpired={isPrepaidExpired}
        renewalDate={renewalDate}
        billing={billing}
        prepaidRenewalPlan={prepaidRenewalPlan}
        subscription={subscription}
        currency={currency}
        currentPlan={currentPlan}
        userId={userId}
        businessId={businessId}
        businessSlug={businessSlug}
        portalHref={portalHref}
      />
      <CreditsDialog
        creditsDialogOpen={creditsDialogOpen}
        setCreditsDialogOpen={setCreditsDialogOpen}
      />
    </div>
  );
}
