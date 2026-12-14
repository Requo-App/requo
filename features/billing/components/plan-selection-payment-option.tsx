"use client";

import type { LucideIcon } from "lucide-react";

import { RadioGroupItem } from "@/components/ui/radio-group";
import type { BillingProvider } from "@/lib/billing/types";
import { cn } from "@/lib/utils";

/** Labelled radio option for a payment provider. */
export function PaymentMethodOption({
  value,
  label,
  description,
  icon: Icon,
  selected,
  disabled,
}: {
  value: BillingProvider;
  label: string;
  description: string;
  icon: LucideIcon;
  selected: boolean;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border border-border/70 bg-card/80 p-3 transition-colors",
        "hover:border-border",
        selected && "border-primary/40 bg-accent/20",
        disabled && "cursor-not-allowed opacity-60",
      )}
      htmlFor={`payment-provider-${value}`}
    >
      <RadioGroupItem
        className="mt-0.5"
        disabled={disabled}
        id={`payment-provider-${value}`}
        value={value}
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
          <Icon
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          {label}
        </span>
        <span className="text-xs text-muted-foreground">{description}</span>
      </span>
    </label>
  );
}
