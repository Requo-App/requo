/** Quote editor seeding (validity defaults, initial values from inquiry/detail) and reminder kinds. */

import type {
  DashboardQuoteDetailCore,
  DashboardQuoteItem,
  QuoteInquiryPrefill,
  QuoteReminderKind,
  QuoteStatus,
} from "@/features/quotes/types";
import { getTodayUtcDateString } from "@/lib/calendar";

import {
  centsToMoneyInput,
  createQuoteEditorLineItem,
} from "./utils-money";
function normalizeQuoteValidityDays(validityDays?: number) {
  if (!Number.isFinite(validityDays)) {
    return 14;
  }

  return Math.min(365, Math.max(1, Math.trunc(validityDays as number)));
}

export function getDefaultQuoteValidityDate(validityDays = 14) {
  // The validity date is a UTC calendar date: adding the days in local time
  // and then formatting in UTC shifts the result by a day east of UTC.
  const days = normalizeQuoteValidityDays(validityDays);

  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

export function buildQuoteTitleFromInquiry(inquiry: QuoteInquiryPrefill) {
  return `${inquiry.subject ?? inquiry.customerName} quote`;
}

export function getQuoteEditorInitialValuesFromInquiry(
  inquiry: QuoteInquiryPrefill,
  options?: {
    defaultQuoteNotes?: string | null;
    defaultQuoteTerms?: string | null;
    defaultQuoteValidityDays?: number;
  },
) {
  return {
    title: buildQuoteTitleFromInquiry(inquiry),
    customerName: inquiry.customerName,
    customerEmail: inquiry.customerEmail,
    customerContactMethod: inquiry.customerContactMethod,
    customerContactHandle: inquiry.customerContactHandle,
    notes: options?.defaultQuoteNotes?.trim() ?? "",
    terms: options?.defaultQuoteTerms?.trim() ?? "",
    validUntil: getDefaultQuoteValidityDate(options?.defaultQuoteValidityDays),
    discount: "",
    discountType: "amount" as const,
    tax: "",
    taxType: "amount" as const,
    taxLabel: "",
    items: [createQuoteEditorLineItem()],
  };
}

/**
 * Seeds the editor from a quote.
 *
 * Reads only the quote's own fields plus its line items, so it accepts the
 * staged `getQuoteDetailCoreForBusiness` slice (core + items) as well as the
 * whole-record aggregate.
 */
export function getQuoteEditorInitialValuesFromDetail(
  quote: DashboardQuoteDetailCore & { items: DashboardQuoteItem[] },
) {
  return {
    title: quote.title,
    customerName: quote.customerName,
    customerEmail: quote.customerEmail,
    customerContactMethod: quote.customerContactMethod,
    customerContactHandle: quote.customerContactHandle,
    notes: quote.notes ?? "",
    terms: quote.terms ?? "",
    validUntil: quote.validUntil,
    discount: centsToMoneyInput(quote.discountInCents),
    discountType: "amount" as const,
    tax: centsToMoneyInput(quote.taxInCents),
    // The quote stores an absolute tax amount, so the editor must not read it
    // back as a percentage — a percentage seed re-prices the tax against the
    // subtotal and inflates the total on the next save.
    taxType: "amount" as const,
    taxLabel: quote.taxLabel ?? "",
    items: quote.items.length
      ? quote.items.map((item) => ({
          id: item.id,
          description: item.description,
          quantity: String(item.quantity),
          unitPrice: centsToMoneyInput(item.unitPriceInCents),
        }))
      : [createQuoteEditorLineItem()],
  };
}

export function isQuotePastValidityDate(validUntil: string) {
  return validUntil < getTodayUtcDateString();
}

export function getFutureUtcDateString(daysAhead: number) {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

export function getQuoteReminderKinds(input: {
  status: QuoteStatus;
  sentAt: Date | null;
  customerRespondedAt: Date | null;
  validUntil: string;
  /** Days after sending before a follow-up is due (from config on the server). */
  followUpReminderDays: number;
  /** Days before validity expiry that count as "expiring soon" (from config). */
  expiringSoonReminderDays: number;
  now?: Date;
}) {
  if (input.status !== "sent" || input.customerRespondedAt) {
    return [] satisfies QuoteReminderKind[];
  }

  const now = input.now ?? new Date();
  const reminderKinds: QuoteReminderKind[] = [];
  const followUpDueAt = new Date(
    now.getTime() - input.followUpReminderDays * 24 * 60 * 60 * 1000,
  );
  // Cutoff derives from the same `now` as `today` below — previously it
  // read the wall clock again via getFutureUtcDateString, so a caller
  // passing an explicit `now` (tests, backfills) got a mixed window.
  const expiringSoonCutoff = new Date(
    now.getTime() + input.expiringSoonReminderDays * 24 * 60 * 60 * 1000,
  )
    .toISOString()
    .slice(0, 10);
  const today = now.toISOString().slice(0, 10);

  if (input.sentAt && input.sentAt <= followUpDueAt) {
    reminderKinds.push("follow_up_due");
  }

  if (input.validUntil >= today && input.validUntil <= expiringSoonCutoff) {
    reminderKinds.push("expiring_soon");
  }

  return reminderKinds;
}

/* ---------------------------------------------------------------------------
 * Send channel helpers
 * --------------------------------------------------------------------------- */

