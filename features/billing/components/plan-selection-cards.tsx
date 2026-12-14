"use client";

import { ArrowUpRight, Check, QrCode } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  formatPrice,
  getMonthlyEquivalentLabel,
  getPlanPriceLabel,
} from "@/lib/billing/plans";
import type {
  BillingCurrency,
  BillingInterval,
  BillingProvider,
  PaidPlan,
} from "@/lib/billing/types";
import { planMeta } from "@/lib/plans";
import type { PlanTier } from "@/lib/plans/plans";
import { cn } from "@/lib/utils";

import { planCards } from "./plan-selection-data";

/** Plan card grid with per-plan CTA state (current, renewal, locked, downgrade). */
export function PlanCardsGrid({
  currentPlan,
  isTrialing,
  targetPlan,
  prepaidRenewalPlan,
  interval,
  priceCurrency,
  currency,
  activeProvider,
  onSelectPlan,
}: {
  currentPlan: PlanTier;
  isTrialing: boolean;
  targetPlan?: PaidPlan;
  prepaidRenewalPlan: PaidPlan | null;
  interval: BillingInterval;
  priceCurrency: BillingCurrency;
  currency: BillingCurrency;
  activeProvider: BillingProvider;
  onSelectPlan: (plan: PaidPlan) => void;
}) {
  return (
          <div className="grid gap-4 sm:grid-cols-3">
            {planCards.map((card) => {
              const isCurrentPlan = currentPlan === card.id && !isTrialing;
              const isRenewalPlan = prepaidRenewalPlan === card.id;
              const isPlanChangeLocked =
                prepaidRenewalPlan !== null && !isRenewalPlan;
              const isPreferredPlan =
                !isCurrentPlan &&
                !isPlanChangeLocked &&
                (targetPlan === card.id ||
                  (!targetPlan &&
                    card.id === "pro" &&
                    (currentPlan === "free" || isTrialing)) ||
                  (!targetPlan &&
                    card.id === "business" &&
                    currentPlan === "pro" &&
                    !isTrialing));
              const isPaidPlan = card.id !== "free";
              const isDowngrade =
                isPaidPlan && currentPlan === "business" && card.id === "pro";

              return (
                <div
                  className={cn(
                    "flex flex-col rounded-xl border border-border/70 bg-card/80 p-4",
                    isPreferredPlan &&
                      "border-primary/30 bg-accent/20 shadow-[0_0_0_1px_color-mix(in_srgb,var(--primary)_8%,transparent)]",
                  )}
                  key={card.id}
                >
                  {/* Plan name */}
                  <h3 className="font-heading text-base font-semibold text-foreground">
                    {planMeta[card.id].label}
                  </h3>

                  {/* Price */}
                  <div className="mt-1.5">
                    {isPaidPlan ? (
                      <>
                        <p className="font-heading text-xl font-semibold tracking-tight text-foreground">
                          {getPlanPriceLabel(card.id as PaidPlan, priceCurrency, interval)}
                        </p>
                        {interval === "yearly" ? (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {getMonthlyEquivalentLabel(card.id as PaidPlan, priceCurrency)} billed yearly
                          </p>
                        ) : (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            billed monthly
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="font-heading text-xl font-semibold tracking-tight text-foreground">
                          {formatPrice(0, currency)}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          free forever
                        </p>
                      </>
                    )}
                  </div>

                  {/* CTA */}
                  <div className="mt-3">
                    {isCurrentPlan && !isRenewalPlan ? (
                      <Button
                        className="w-full"
                        disabled
                        variant="outline"
                        size="sm"
                        type="button"
                      >
                        Current plan
                      </Button>
                    ) : isRenewalPlan ? (
                      <Button
                        className="w-full"
                        onClick={() => onSelectPlan(card.id as PaidPlan)}
                        size="sm"
                        type="button"
                      >
                        <QrCode data-icon="inline-start" />
                        Renew with QR Ph
                      </Button>
                    ) : isPaidPlan && isPlanChangeLocked ? (
                      <Button
                        className="w-full"
                        disabled
                        variant="outline"
                        size="sm"
                        type="button"
                      >
                        Plan change locked
                      </Button>
                    ) : isPaidPlan && !isDowngrade ? (
                      <Button
                        className="w-full"
                        onClick={() => onSelectPlan(card.id as PaidPlan)}
                        variant={isPreferredPlan ? "default" : "outline"}
                        size="sm"
                        type="button"
                      >
                        {activeProvider === "paymongo" ? (
                          <>
                            <QrCode data-icon="inline-start" />
                            Pay with QR Ph
                          </>
                        ) : (
                          <>
                            <ArrowUpRight data-icon="inline-start" />
                            {card.id === "pro"
                              ? isTrialing
                                ? "Subscribe to Pro"
                                : "Upgrade to Pro"
                              : "Upgrade to Business"}
                          </>
                        )}
                      </Button>
                    ) : isPaidPlan && isDowngrade ? (
                      <Button
                        className="w-full"
                        disabled
                        variant="outline"
                        size="sm"
                        type="button"
                      >
                        Downgrade
                      </Button>
                    ) : (
                      <Button
                        className="w-full"
                        disabled
                        variant="outline"
                        size="sm"
                        type="button"
                      >
                        {isTrialing ? "Default after trial" : "Free plan"}
                      </Button>
                    )}
                  </div>

                  {/* Features */}
                  <p className="mt-4 text-xs font-medium text-muted-foreground">
                    {card.tagline}
                  </p>
                  <ul className="mt-2 grid gap-1.5">
                    {card.highlights.map((highlight) => (
                      <li className="flex items-start gap-2" key={highlight}>
                        <Check className="mt-0.5 size-3.5 shrink-0 text-primary-ink" />
                        <span className="text-sm text-muted-foreground">
                          {highlight}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
  );
}
