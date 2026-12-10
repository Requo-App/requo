"use client";

import { Badge } from "@/components/ui/badge";
import { getYearlySavingsPercent } from "@/lib/billing/plans";
import type { BillingCurrency, BillingInterval } from "@/lib/billing/types";
import { cn } from "@/lib/utils";

/** Annual/monthly billing-interval toggle with the yearly savings badge. */
export function PlanIntervalToggle({
  interval,
  priceCurrency,
  onIntervalChange,
}: {
  interval: BillingInterval;
  priceCurrency: BillingCurrency;
  onIntervalChange: (interval: BillingInterval) => void;
}) {
  return (
          <div className="flex justify-center">
            <div className="inline-flex items-center rounded-lg border border-border/70 bg-muted/50 p-0.5">
              <button
                type="button"
                onClick={() => onIntervalChange("yearly")}
                className={cn(
                  "relative inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
                  interval === "yearly"
                    ? "bg-[var(--control-bg)] text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Annual
                <Badge variant="secondary" className="px-1 font-medium text-xs">
                  -{getYearlySavingsPercent("pro", priceCurrency)}%
                </Badge>
              </button>
              <button
                type="button"
                onClick={() => onIntervalChange("monthly")}
                className={cn(
                  "relative inline-flex items-center rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
                  interval === "monthly"
                    ? "bg-[var(--control-bg)] text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Monthly
              </button>
            </div>
          </div>
  );
}
