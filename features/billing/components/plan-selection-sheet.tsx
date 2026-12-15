"use client";

import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  BillingCurrency,
  BillingInterval,
  PaidPlan,
} from "@/lib/billing/types";
import type { PlanTier } from "@/lib/plans/plans";

import { PlanCardsGrid } from "./plan-selection-cards";
import { PlanUpgradeConfirm } from "./plan-selection-confirm";
import { PlanIntervalToggle } from "./plan-selection-interval";

type PlanSelectionSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPlan: PlanTier;
  /** Current business is inside its Pro trial and still needs to subscribe. */
  isTrialing?: boolean;
  targetPlan?: PaidPlan;
  onSelectPlan: (plan: PaidPlan, interval: BillingInterval) => void;
  /** Billing currency for the business; defaults to USD for a new business. */
  currency?: BillingCurrency;
  businessId?: string;
  businessSlug?: string;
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
}: PlanSelectionSheetProps) {
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [confirmingPlan, setConfirmingPlan] = useState<PaidPlan | null>(null);

  const isUpgrade = currentPlan !== "free" && !isTrialing;

  function handleSelectPlan(plan: PaidPlan) {
    if (isUpgrade) {
      // Show inline confirmation for paid→paid upgrades.
      setConfirmingPlan(plan);
    } else {
      onSelectPlan(plan, interval);
    }
  }

  function handleConfirmUpgrade() {
    if (confirmingPlan) {
      onSelectPlan(confirmingPlan, interval);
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
              <PlanIntervalToggle
                interval={interval}
                onIntervalChange={setInterval}
                priceCurrency={currency}
              />

              <PlanCardsGrid
                currency={currency}
                currentPlan={currentPlan}
                interval={interval}
                isTrialing={isTrialing}
                onSelectPlan={handleSelectPlan}
                priceCurrency={currency}
                targetPlan={targetPlan}
              />
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
