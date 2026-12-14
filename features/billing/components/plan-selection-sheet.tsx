"use client";

import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PaymongoEligibility } from "@/lib/billing/paymongo-eligibility";
import type {
  BillingCurrency,
  BillingInterval,
  BillingProvider,
  PaidPlan,
} from "@/lib/billing/types";
import type { PlanTier } from "@/lib/plans/plans";

import { PlanCardsGrid } from "./plan-selection-cards";
import { PlanUpgradeConfirm } from "./plan-selection-confirm";
import { PlanIntervalToggle } from "./plan-selection-interval";
import { PlanPaymentMethodPicker } from "./plan-selection-picker";

type PlanSelectionSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPlan: PlanTier;
  /** Current business is inside its Pro trial and still needs to subscribe. */
  isTrialing?: boolean;
  targetPlan?: PaidPlan;
  onSelectPlan: (
    plan: PaidPlan,
    interval: BillingInterval,
    provider: BillingProvider,
  ) => void;
  /** Billing currency for the business; defaults to USD for a new business. */
  currency?: BillingCurrency;
  businessId?: string;
  businessSlug?: string;
  /**
   * QR Ph availability. When QR Ph is unavailable the sheet offers Polar
   * only; when a prepaid term is active the sheet forces QR Ph and locks plan
   * changes until that term ends.
   */
  qrPh?: PaymongoEligibility;
};

export function PlanSelectionSheet({
  open,
  onOpenChange,
  currentPlan,
  isTrialing = false,
  targetPlan,
  onSelectPlan,
  currency = "USD",
  businessId,
  businessSlug,
  qrPh,
}: PlanSelectionSheetProps) {
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [confirmingPlan, setConfirmingPlan] = useState<PaidPlan | null>(null);
  const [paymentProvider, setPaymentProvider] =
    useState<BillingProvider>("polar");

  const prepaidRenewalPlan = qrPh?.available ? qrPh.renewablePlan : null;
  const activeProvider: BillingProvider = prepaidRenewalPlan
    ? "paymongo"
    : paymentProvider;
  // QR Ph is priced and charged in PHP regardless of any other display
  // currency. PayMongo never converts.
  const priceCurrency: BillingCurrency =
    activeProvider === "paymongo" ? "PHP" : currency;

  const isUpgrade = currentPlan !== "free" && !isTrialing && !prepaidRenewalPlan;

  function handleSelectPlan(plan: PaidPlan) {
    if (isUpgrade && activeProvider === "polar") {
      // Show inline confirmation for paid→paid upgrades. QR Ph renewals are
      // direct: they extend the prepaid term instead of prorating a cycle.
      setConfirmingPlan(plan);
    } else {
      onSelectPlan(plan, interval, activeProvider);
    }
  }

  function handleConfirmUpgrade() {
    if (confirmingPlan) {
      onSelectPlan(confirmingPlan, interval, "polar");
      setConfirmingPlan(null);
    }
  }

  function handleOpenChange(value: boolean) {
    if (!value) setConfirmingPlan(null);
    onOpenChange(value);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="plan-selection-layer-content sm:max-w-[780px] lg:max-w-[860px]"
        overlayClassName="plan-selection-layer-overlay"
      >
        <DialogHeader className="border-b-0">
          <DialogTitle>{isTrialing ? "Choose a plan" : "Upgrade Plan"}</DialogTitle>
          <DialogDescription>
            {isTrialing
              ? "Choose a paid plan to keep Pro features, or let the trial end and continue on Free."
              : qrPh?.available
                ? "Choose a plan and how you'd like to pay."
                : "Choose the plan that fits your workflow."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5 px-5 pb-5 sm:px-6 sm:pb-6">
          {/* Upgrade confirmation */}
          {confirmingPlan ? (
            <PlanUpgradeConfirm
              businessId={businessId}
              businessSlug={businessSlug}
              confirmingPlan={confirmingPlan}
              currency={currency}
              interval={interval}
              onCancel={() => setConfirmingPlan(null)}
              onConfirm={handleConfirmUpgrade}
            />
          ) : (
            <>
              <PlanPaymentMethodPicker
                activeProvider={activeProvider}
                onProviderChange={setPaymentProvider}
                prepaidRenewalPlan={prepaidRenewalPlan}
                qrPh={qrPh}
              />

              <PlanIntervalToggle
                interval={interval}
                onIntervalChange={setInterval}
                priceCurrency={priceCurrency}
              />

              <PlanCardsGrid
                activeProvider={activeProvider}
                currency={currency}
                currentPlan={currentPlan}
                interval={interval}
                isTrialing={isTrialing}
                onSelectPlan={handleSelectPlan}
                prepaidRenewalPlan={prepaidRenewalPlan}
                priceCurrency={priceCurrency}
                targetPlan={targetPlan}
              />
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
