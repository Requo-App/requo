"use client";

import { CreditCard, QrCode } from "lucide-react";

import { RadioGroup } from "@/components/ui/radio-group";
import type { PaymongoEligibility } from "@/lib/billing/paymongo-eligibility";
import type { BillingProvider, PaidPlan } from "@/lib/billing/types";
import { planMeta } from "@/lib/plans";

import { formatRenewalDate } from "./plan-selection-format";
import { PaymentMethodOption } from "./plan-selection-payment-option";

/** Polar vs QR Ph payment-method radio group (hidden when QR Ph is unavailable). */
export function PlanPaymentMethodPicker({
  qrPh,
  prepaidRenewalPlan,
  activeProvider,
  onProviderChange,
}: {
  qrPh?: PaymongoEligibility;
  prepaidRenewalPlan: PaidPlan | null;
  activeProvider: BillingProvider;
  onProviderChange: (provider: BillingProvider) => void;
}) {
  if (!qrPh?.available) {
    return null;
  }

  return (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-muted-foreground">
                Payment method
              </p>
              <RadioGroup
                className="grid gap-2 sm:grid-cols-2"
                disabled={Boolean(prepaidRenewalPlan)}
                onValueChange={(value) =>
                  onProviderChange(value as BillingProvider)
                }
                value={activeProvider}
              >
                <PaymentMethodOption
                  description="Renews automatically. Cancel anytime."
                  disabled={Boolean(prepaidRenewalPlan)}
                  icon={CreditCard}
                  label="Card, Google Pay, or Apple Pay"
                  selected={activeProvider === "polar"}
                  value="polar"
                />
                <PaymentMethodOption
                  description="One-time payment. Doesn't renew automatically."
                  disabled={Boolean(prepaidRenewalPlan)}
                  icon={QrCode}
                  label="QR Ph"
                  selected={activeProvider === "paymongo"}
                  value="paymongo"
                />
              </RadioGroup>
              {activeProvider === "paymongo" ? (
                <p className="text-xs text-muted-foreground">
                  QR Ph doesn&apos;t auto-renew. Pay again before the term ends
                  to keep your plan.
                </p>
              ) : null}
              {qrPh.renewablePlan && qrPh.lockedUntil ? (
                <p className="text-xs text-muted-foreground">
                  Your prepaid term ends{" "}
                  {formatRenewalDate(qrPh.lockedUntil)}. Renew{" "}
                  {planMeta[qrPh.renewablePlan].label} with QR Ph, or switch
                  plans after it ends.
                </p>
              ) : null}
            </div>
  );
}
