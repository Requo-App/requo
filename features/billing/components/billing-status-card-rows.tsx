"use client";

/** Billing status card rows: detail row, usage bar, and subscription status badge. */

/**
 * Billing settings sections for business settings.
 *
 * Stacked reference-style layout: subscription summary, credits usage,
 * billing management (Polar customer portal), and cancellation.
 * Subscription changes (upgrade, payment method, cancel, refund) all happen
 * in the Polar customer portal; this UI summarizes state and deep-links there.
 */

import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleMinus,
  Clock,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";

import { statusConfig } from "./billing-status-card-utils";
/* ── Detail row ─────────────────────────────────────────────────────────── */

export function DetailRow({
  icon: Icon,
  label,
  value,
  detail,
  leading,
}: {
  icon?: React.ElementType;
  label: string;
  value: string;
  detail?: string;
  leading?: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {Icon ? (
        <Icon
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      ) : null}
      {leading}
      <p className="min-w-0 truncate text-sm">
        <span className="text-muted-foreground">{label} </span>
        <span className="font-semibold text-foreground">{value}</span>
        {detail ? (
          <span className="text-muted-foreground"> ({detail})</span>
        ) : null}
      </p>
    </div>
  );
}

/* ── Usage bar ──────────────────────────────────────────────────────────── */

export function UsageBar({
  ariaLabel,
  used,
  limit,
  unit,
  note,
}: {
  ariaLabel: string;
  used: number;
  limit: number;
  unit: string;
  note: string;
}) {
  // The bar represents the remaining allowance: it starts full and drains
  // as the month's credits are consumed.
  const usedPct =
    limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const remainingPct = Math.max(0, 100 - usedPct);

  return (
    <div className="flex flex-col gap-2">
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuenow={remainingPct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-primary [transition:width_var(--motion-duration-slow)_var(--motion-ease-standard)] motion-reduce:transition-none"
          style={{ width: `${remainingPct}%` }}
        />
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{note}</span>
        <span className="tabular-nums">
          {used.toLocaleString()} {unit} used · {remainingPct} % left
        </span>
      </div>
    </div>
  );
}

export function StatusBadge({
  status,
  canceled,
}: {
  status: string;
  canceled?: boolean;
}) {
  // If active but canceledAt is set, show "Canceling" instead of "Active"
  const effectiveStatus = status === "active" && canceled ? "canceled" : status;
  const config = Object.hasOwn(statusConfig, effectiveStatus)
    ? statusConfig[effectiveStatus]
    : undefined;

  if (!config) {
    return <Badge variant="outline">Free</Badge>;
  }

  const Icon =
    effectiveStatus === "active"
      ? CircleCheck
      : effectiveStatus === "past_due"
        ? CircleAlert
        : effectiveStatus === "pending"
          ? Clock
          : effectiveStatus === "incomplete"
            ? CircleDashed
            : CircleMinus;

  return (
    <Badge variant={config.variant}>
      <Icon className="size-3" />
      {config.label}
    </Badge>
  );
}

