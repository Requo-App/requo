"use client";

import { ArrowUpRight, CreditCard } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getPlanPriceLabel } from "@/lib/billing/plans";
import type { BillingCurrency, BillingInterval, PaidPlan } from "@/lib/billing/types";
import { planMeta } from "@/lib/plans";

/** Inline confirmation shown for paid-to-paid Polar upgrades (prorated). */
export function PlanUpgradeConfirm({
  confirmingPlan,
  currency,
  interval,
  businessId,
  businessSlug,
  onCancel,
  onConfirm,
}: {
  confirmingPlan: PaidPlan;
  currency: BillingCurrency;
  interval: BillingInterval;
  businessId?: string;
  businessSlug?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
            <div className="flex flex-col items-center gap-4 rounded-xl border border-border/70 bg-muted/30 p-6 text-center">
              <div>
                <p className="text-base font-semibold text-foreground">
                  Upgrade to {planMeta[confirmingPlan].label}?
                </p>
                <p className="mt-1.5 text-sm text-muted-foreground max-w-[40ch]">
                  Your plan will change immediately. The price difference will be
                  prorated on your next billing cycle.
                </p>
                <p className="mt-3 font-heading text-lg font-semibold text-foreground">
                  {getPlanPriceLabel(confirmingPlan, currency, interval)}
                </p>
              </div>
              <div className="flex flex-col items-center gap-3">
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onCancel}
                    type="button"
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={onConfirm}
                    type="button"
                  >
                    <ArrowUpRight data-icon="inline-start" />
                    Confirm upgrade
                  </Button>
                </div>
                {businessId && (
                  <a
                    href={`/api/billing/polar/customer-portal?businessId=${encodeURIComponent(businessId)}${businessSlug ? `&businessSlug=${encodeURIComponent(businessSlug)}` : ""}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <CreditCard className="size-3.5" />
                    Change payment method
                  </a>
                )}
              </div>
            </div>
  );
}
