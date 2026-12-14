"use client";

/** Shared formatting/status helpers for assistant tool-result cards. */

import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";
import {
  inquiryStatusLabels,
  inquiryStatusTones,
} from "@/features/inquiries/utils";
import { quoteStatusLabels, quoteStatusTones } from "@/features/quotes/utils";
import { getCachedNumberFormat } from "@/lib/intl-format";

// ---------------------------------------------------------------------------
// Shared utilities
// ---------------------------------------------------------------------------

export function formatCurrency(value: number, currency = "USD") {
  return getCachedNumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatRelativeDate(date: string | Date) {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ---------------------------------------------------------------------------
// Status badges
// ---------------------------------------------------------------------------

/**
 * Assistant tool payloads type `status` as an unvalidated `string`, so these
 * adapters narrow it against the canonical status maps and degrade to a
 * neutral tone for anything unrecognized. The colour vocabulary lives in
 * `components/shared/status-badge` — do not re-declare it here.
 *
 * `Object.hasOwn` rather than `in`: `in` walks the prototype chain, so a value
 * like `"constructor"` would resolve to a function instead of falling back.
 */
export function resolveStatus<T extends string>(
  value: string,
  tones: Record<T, StatusTone>,
  labels: Record<T, string>,
): { tone: StatusTone; label: string } {
  return Object.hasOwn(tones, value)
    ? { tone: tones[value as T], label: labels[value as T] }
    : { tone: "neutral", label: value };
}

export function InquiryStatusBadge({ status }: { status: string }) {
  const { tone, label } = resolveStatus(
    status,
    inquiryStatusTones,
    inquiryStatusLabels,
  );
  return <StatusBadge tone={tone} label={label} />;
}

export function QuoteStatusBadge({ status }: { status: string }) {
  const { tone, label } = resolveStatus(
    status,
    quoteStatusTones,
    quoteStatusLabels,
  );
  return <StatusBadge tone={tone} label={label} />;
}

