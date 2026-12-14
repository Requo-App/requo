import type { StatusTone } from "@/components/shared/status-badge";
import { formatQuoteMoney, getTodayUtcDateString } from "@/features/quotes/utils";
import type { InvoiceStatus, PaymentMethod } from "@/features/invoices/types";
import { addCalendarDays } from "@/lib/calendar";

export { formatQuoteMoney };

/**
 * Semantic tone per status — the colour lives in `components/shared/status-badge`.
 *
 * Exhaustive `Record`, so adding an `InvoiceStatus` member fails the typecheck
 * until a tone is chosen for it.
 */
export const invoiceStatusTones: Record<InvoiceStatus, StatusTone> = {
  draft: "neutral",
  sent: "info",
  unpaid: "warning",
  partially_paid: "attention",
  paid: "success",
  overdue: "danger",
  voided: "neutral",
};

export function parseMoneyToCents(value: unknown): number {
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) return Number.NaN;
    return value;
  }
  if (typeof value !== "string") return Number.NaN;
  const normalized = value.trim().replace(/,/g, "");
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match) return Number.NaN;
  const whole = Number(match[1]);
  const fraction = (match[2] ?? "").padEnd(2, "0");
  const cents = Number(fraction || "0");
  const result = whole * 100 + cents;
  return Number.isSafeInteger(result) ? result : Number.NaN;
}

/** Whole calendar days after `dateString` — identical logic lives in lib/calendar. */
export const addDays = addCalendarDays;

export function calculateInvoicePaymentState({
  totalInCents,
  paidInCents,
  dueDate,
  lifecycleStatus,
  today = getTodayUtcDateString(),
}: {
  totalInCents: number;
  paidInCents: number;
  dueDate: string;
  lifecycleStatus: InvoiceStatus;
  today?: string;
}): { paidInCents: number; balanceInCents: number; status: InvoiceStatus } {
  const paid = Math.min(Math.max(0, paidInCents), Math.max(0, totalInCents));
  const balance = Math.max(0, totalInCents - paid);
  if (lifecycleStatus === "draft" || lifecycleStatus === "voided") {
    return { paidInCents: paid, balanceInCents: balance, status: lifecycleStatus };
  }
  if (balance === 0) return { paidInCents: paid, balanceInCents: 0, status: "paid" };
  if (dueDate < today) return { paidInCents: paid, balanceInCents: balance, status: "overdue" };
  if (paid > 0) return { paidInCents: paid, balanceInCents: balance, status: "partially_paid" };
  return { paidInCents: 0, balanceInCents: balance, status: "unpaid" };
}

export function getInvoiceStatusLabel(status: InvoiceStatus) {
  return {
    draft: "Draft",
    sent: "Sent",
    unpaid: "Unpaid",
    partially_paid: "Partially paid",
    paid: "Paid",
    overdue: "Overdue",
    voided: "Void",
  }[status];
}

/**
 * Display labels for payment methods — single home so the list filters,
 * table, and cards agree (previously duplicated across files).
 */
export const paymentMethodLabels: Record<PaymentMethod, string> = {
  cash: "Cash",
  bank_transfer: "Bank transfer",
  gcash: "GCash",
  maya: "Maya",
  check: "Check",
  other: "Other",
};

export function getPaymentMethodLabel(method: PaymentMethod) {
  return paymentMethodLabels[method];
}

export type PaymentListStatus = "recorded" | "voided";

/**
 * Semantic tone per payment status — the colour lives in
 * `components/shared/status-badge`. Exhaustive `Record`, so a new status
 * fails the typecheck until a tone is chosen for it.
 */
export const paymentStatusTones: Record<PaymentListStatus, StatusTone> = {
  recorded: "success",
  voided: "neutral",
};

export function getPaymentStatusLabel(status: PaymentListStatus) {
  return status === "recorded" ? "Recorded" : "Voided";
}
