"use client";

/** Prepaid QR Ph, manage-billing, and cancel sections of the billing status card. */

import { CircleMinus, CreditCard, QrCode } from "lucide-react";

import { Button } from "@/components/ui/button";
import { UpgradeButton } from "@/features/billing/components/upgrade-button";
import type { BusinessBillingOverview } from "@/features/billing/types";
import { getPaymongoIneligibilityMessage, isPaidPlan } from "@/lib/billing/paymongo-eligibility";
import type { PaidPlan } from "@/lib/billing/types";

import { formatBillingDate } from "./billing-status-card-utils";

export function BillingPortalSections({
  canManageBilling,
  canManageInPortal,
  isPrepaid,
  isPrepaidExpired,
  renewalDate,
  billing,
  prepaidRenewalPlan,
  subscription,
  currency,
  currentPlan,
  userId,
  businessId,
  businessSlug,
  portalHref,
}: {
  canManageBilling: boolean;
  canManageInPortal: boolean;
  isPrepaid: boolean;
  isPrepaidExpired: boolean;
  renewalDate: Date | null;
  billing: BusinessBillingOverview;
  prepaidRenewalPlan: PaidPlan | null;
  subscription: BusinessBillingOverview["subscription"];
  currency: BusinessBillingOverview["billingCurrency"];
  currentPlan: BusinessBillingOverview["currentPlan"];
  userId: string;
  businessId: string;
  businessSlug: string;
  portalHref: string;
}) {
  return (
    <>
      {/* Prepaid QR Ph billing */}
      {canManageBilling && isPrepaid ? (
        <section
          aria-labelledby="billing-prepaid-heading"
          className="flex flex-col gap-2"
        >
          <h2
            id="billing-prepaid-heading"
            className="text-sm font-semibold text-foreground"
          >
            Prepaid billing
          </h2>
          <p className="text-sm text-muted-foreground">
            {isPrepaidExpired
              ? `Your prepaid term ended ${formatBillingDate(renewalDate)}. Renew with QR Ph to restore access.`
              : `QR Ph payments are one-time and don't renew automatically. Renew any time to extend your access from ${formatBillingDate(renewalDate)}.`}
          </p>
          {billing.qrPh.available ? (
            <div>
              <UpgradeButton
                allowHighestPlan
                currency={currency}
                currentPlan={currentPlan}
                qrPh={billing.qrPh}
                targetPlan={
                  prepaidRenewalPlan ??
                  (isPaidPlan(subscription?.plan) ? subscription.plan : undefined)
                }
                userId={userId}
                businessId={businessId}
                businessSlug={businessSlug}
                variant="outline"
              >
                <QrCode data-icon="inline-start" />
                Renew with QR Ph
              </UpgradeButton>
            </div>
          ) : billing.qrPh.reason ? (
            <p className="text-sm text-muted-foreground">
              {getPaymongoIneligibilityMessage(billing.qrPh.reason)}
            </p>
          ) : null}
        </section>
      ) : null}

      {/* Manage billing information */}
      {canManageBilling && canManageInPortal ? (
        <section
          aria-labelledby="billing-manage-heading"
          className="flex flex-col gap-2"
        >
          <h2
            id="billing-manage-heading"
            className="text-sm font-semibold text-foreground"
          >
            Manage billing information
          </h2>
          <p className="text-sm text-muted-foreground">
            Edit payment method, see your invoices and more
          </p>
          <div>
            <Button variant="outline" size="sm" asChild>
              <a href={portalHref} target="_blank" rel="noopener noreferrer">
                <CreditCard data-icon="inline-start" />
                View billing details
              </a>
            </Button>
          </div>
        </section>
      ) : null}

      {/* Cancel */}
      {canManageBilling && canManageInPortal ? (
        <section
          aria-labelledby="billing-cancel-heading"
          className="flex flex-col gap-2"
        >
          <h2
            id="billing-cancel-heading"
            className="text-sm font-semibold text-foreground"
          >
            Cancel your subscription
          </h2>
          <p className="text-sm text-muted-foreground">
            Your business returns to the Free plan at the end of the billing
            period
          </p>
          <div>
            <Button
              variant="outline"
              size="sm"
              className="text-destructive-ink hover:text-destructive-ink"
              asChild
            >
              <a href={portalHref} target="_blank" rel="noopener noreferrer">
                <CircleMinus data-icon="inline-start" />
                Cancel plan
              </a>
            </Button>
          </div>
        </section>
      ) : null}
    </>
  );
}
