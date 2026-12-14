"use client";

/** Subscription summary section of the billing status card. */

import {
  ArrowUpRight,
  CalendarDays,
  CircleAlert,
  Crown,
  Mail,
  QrCode,
  Tag,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { StartTrialButton } from "@/features/billing/components/start-trial-button";
import { UpgradeButton } from "@/features/billing/components/upgrade-button";
import { PaymentMethodIcon } from "@/features/billing/components/payment-method-icon";
import type { BusinessBillingOverview } from "@/features/billing/types";
import type { PaidPlan } from "@/lib/billing/types";
import { planMeta } from "@/lib/plans";

import { DetailRow, StatusBadge } from "./billing-status-card-rows";
import { formatBillingDate, getPaymentMethodDisplay } from "./billing-status-card-utils";

export function SubscriptionSection({
  subscriptionLine,
  canManageBilling,
  subscription,
  currentPlan,
  currency,
  billing,
  userId,
  businessId,
  businessSlug,
  prepaidRenewalPlan,
  renewalDate,
  priceLabel,
  emailsLimit,
}: {
  subscriptionLine: string;
  canManageBilling: boolean;
  subscription: BusinessBillingOverview["subscription"];
  currentPlan: BusinessBillingOverview["currentPlan"];
  currency: BusinessBillingOverview["billingCurrency"];
  billing: BusinessBillingOverview;
  userId: string;
  businessId: string;
  businessSlug: string;
  prepaidRenewalPlan: PaidPlan | null;
  renewalDate: Date | null;
  priceLabel: string;
  emailsLimit: number | null;
}) {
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
  const isPrepaidExpired =
    isPrepaid && renewalDate !== null && renewalDate <= new Date();

  return (
    <section
      aria-labelledby="billing-subscription-heading"
      className="flex flex-col gap-2"
    >
      <h2
        id="billing-subscription-heading"
        className="text-sm font-semibold text-foreground"
      >
        Subscription
      </h2>
      <p className="text-sm text-muted-foreground">{subscriptionLine}</p>
      {!canManageBilling ? (
        <p className="text-xs text-muted-foreground">
          Only the business owner can change the plan or payment method.
        </p>
      ) : null}

      <Card className="border-border/75 bg-card">
        <CardContent className="flex flex-col gap-5 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                {planMeta[currentPlan].label} plan
              </h3>
              {hasSubscription ? (
                <StatusBadge
                  status={subscription.status}
                  canceled={!!subscription.canceledAt}
                />
              ) : null}
            </div>
            {canManageBilling ? (
              currentPlan !== "business" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <UpgradeButton
                    currency={currency}
                    currentPlan={currentPlan}
                    isTrialing={isTrialing}
                    qrPh={billing.qrPh}
                    userId={userId}
                    businessId={businessId}
                    businessSlug={businessSlug}
                    variant="outline"
                  >
                    Compare plans
                  </UpgradeButton>
                  {isTrialing ? (
                    <UpgradeButton
                      currency={currency}
                      currentPlan={currentPlan}
                      isTrialing={isTrialing}
                      qrPh={billing.qrPh}
                      userId={userId}
                      businessId={businessId}
                      businessSlug={businessSlug}
                      targetPlan="pro"
                    >
                      <ArrowUpRight data-icon="inline-start" />
                      Choose a plan
                    </UpgradeButton>
                  ) : isFreePlan && billing.canStartTrial ? (
                    <StartTrialButton
                      businessId={businessId}
                      businessSlug={businessSlug}
                    />
                  ) : (
                    <UpgradeButton
                      allowHighestPlan={prepaidRenewalPlan === "business"}
                      currency={currency}
                      currentPlan={currentPlan}
                      qrPh={billing.qrPh}
                      targetPlan={prepaidRenewalPlan ?? undefined}
                      userId={userId}
                      businessId={businessId}
                      businessSlug={businessSlug}
                    >
                      <ArrowUpRight data-icon="inline-start" />
                      {prepaidRenewalPlan
                        ? "Renew plan"
                        : isFreePlan
                          ? "Subscribe Now"
                          : "Upgrade plan"}
                    </UpgradeButton>
                  )}
                </div>
              ) : prepaidRenewalPlan === "business" ? (
                <UpgradeButton
                  allowHighestPlan
                  currency={currency}
                  currentPlan={currentPlan}
                  qrPh={billing.qrPh}
                  targetPlan="business"
                  userId={userId}
                  businessId={businessId}
                  businessSlug={businessSlug}
                >
                  <QrCode data-icon="inline-start" />
                  Renew plan
                </UpgradeButton>
              ) : (
                <Button disabled variant="outline" size="sm">
                  Highest plan active
                </Button>
              )
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 sm:gap-6">
            <div className="flex flex-col gap-3">
              <DetailRow
                icon={Crown}
                label="Plan"
                value={planMeta[currentPlan].label}
              />
              <DetailRow
                icon={CalendarDays}
                label={
                  isTrialing
                    ? "Trial ends"
                    : isLapsedTrial
                      ? "Trial ended"
                      : isPrepaid
                        ? isPrepaidExpired
                          ? "Prepaid term ended"
                          : "Prepaid term ends"
                        : "Renewal date"
                }
                value={formatBillingDate(renewalDate)}
              />
              <DetailRow
                label="Payment method"
                value={
                  isTrialing
                    ? "No payment method required"
                    : subscription?.paymentMethod
                      ? getPaymentMethodDisplay(
                          subscription.provider,
                          subscription.paymentMethod,
                        )
                      : "No payment method"
                }
                leading={
                  <PaymentMethodIcon method={subscription?.paymentMethod} />
                }
              />
            </div>
            <div className="flex flex-col gap-3 sm:border-l sm:border-border sm:pl-6">
              <DetailRow
                icon={Tag}
                label="Price"
                value={priceLabel}
                detail={
                  isFreePlan
                    ? undefined
                    : isTrialing
                      ? "if you subscribe"
                      : "monthly estimate"
                }
              />
              <DetailRow
                icon={Mail}
                label="Emails included"
                value={
                  emailsLimit === null
                    ? "Unlimited"
                    : `${emailsLimit.toLocaleString()} /month`
                }
              />
            </div>
          </div>

          {subscription?.canceledAt &&
          (subscription.status === "active" ||
            subscription.status === "canceled") ? (
            <Alert
              variant="default"
              className="border-warning/30 bg-warning/10 py-3 text-warning-ink [&>svg]:text-warning-ink"
            >
              <CircleAlert className="size-4" />
              <div>
                <p className="text-sm font-medium">Subscription canceling</p>
                <p className="mt-0.5 text-xs">
                  You&apos;ll keep full access until the end of the billing
                  period.
                </p>
              </div>
            </Alert>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}
