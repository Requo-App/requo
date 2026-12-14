/** Quote money/date formatting, public tokens, line-item factories, parsers, and totals. */

import type {
  DashboardQuoteLibraryItem,
  QuoteEditorLineItemValue,
} from "@/features/quotes/types";
import { prefixedId } from "@/lib/ids";
import { getCachedCurrencyFormat, formatIsoCalendarDate } from "@/lib/intl-format";

export const QUOTE_PUBLIC_TOKEN_LENGTH = 20;

const QUOTE_PUBLIC_TOKEN_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";

export function createQuotePublicToken() {
  // 20 URL-safe chars (~120-bit entropy from a CSPRNG): unguessable in
  // practice, yet compact in the public /quote/[token] URL. Deliberately
  // opaque so it never resembles the sequential quoteNumber beside it.
  // 256 % 64 === 0, so the modulo mapping below is unbiased.
  const bytes = crypto.getRandomValues(
    new Uint8Array(QUOTE_PUBLIC_TOKEN_LENGTH),
  );
  let token = "";

  for (let i = 0; i < bytes.length; i++) {
    token += QUOTE_PUBLIC_TOKEN_ALPHABET[bytes[i] % 64];
  }

  return token;
}

export function getPublicQuoteUrl(token: string) {
  return `/quote/${token}`;
}

export function formatQuoteMoney(amountInCents: number, currency = "USD") {
  return getCachedCurrencyFormat("en-US", currency).format(amountInCents / 100);
}

/**
 * Module-level formatter: `Intl.DateTimeFormat` construction costs far more
 * than formatting, and every quote row renders a date. The option shape is
 * fixed, so one instance serves the whole process.
 */
const quoteDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function formatQuoteDate(value: Date | string) {
  if (typeof value === "string") {
    // Date-only strings are calendar dates, not instants: format them
    // directly and skip both the Date allocation and the Intl formatter.
    const calendarDate = formatIsoCalendarDate(value);
    if (calendarDate) return calendarDate;

    const parsed = new Date(`${value}T00:00:00`);
    return Number.isNaN(parsed.getTime())
      ? "Set a date"
      : quoteDateFormatter.format(parsed);
  }

  if (Number.isNaN(value.getTime())) {
    return "Set a date";
  }

  return quoteDateFormatter.format(value);
}

const quoteDateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatQuoteDateTime(value: Date) {
  if (Number.isNaN(value.getTime())) {
    return "Unavailable";
  }

  return quoteDateTimeFormatter.format(value);
}

export function centsToMoneyInput(amountInCents: number) {
  if (!amountInCents) {
    return "";
  }

  return (amountInCents / 100).toFixed(2);
}

export function createQuoteEditorLineItemValue(
  value?: Partial<{
    id: string;
    description: string;
    quantity: string;
    unitPrice: string;
    aiReview: QuoteEditorLineItemValue["aiReview"];
    aiProductStatus: QuoteEditorLineItemValue["aiProductStatus"];
    aiProductLibraryEntryId: QuoteEditorLineItemValue["aiProductLibraryEntryId"];
    aiProductLibraryItemId: QuoteEditorLineItemValue["aiProductLibraryItemId"];
    aiEvidence: QuoteEditorLineItemValue["aiEvidence"];
  }>,
): QuoteEditorLineItemValue {
  return {
    id: value?.id ?? prefixedId("draft_item"),
    description: value?.description ?? "",
    quantity: value?.quantity ?? "1",
    unitPrice: value?.unitPrice ?? "",
    aiReview: value?.aiReview,
    aiProductStatus: value?.aiProductStatus,
    aiProductLibraryEntryId: value?.aiProductLibraryEntryId,
    aiProductLibraryItemId: value?.aiProductLibraryItemId,
    aiEvidence: value?.aiEvidence,
  };
}

export function createQuoteEditorLineItem(): QuoteEditorLineItemValue {
  return createQuoteEditorLineItemValue();
}

export function createQuoteEditorLineItemFromLibraryItem(
  item: Pick<DashboardQuoteLibraryItem, "description" | "quantity" | "unitPriceInCents">,
) {
  return createQuoteEditorLineItemValue({
    description: item.description,
    quantity: String(item.quantity),
    unitPrice: centsToMoneyInput(item.unitPriceInCents),
  });
}

export function isQuoteEditorLineItemBlank(item: QuoteEditorLineItemValue) {
  const quantity = item.quantity.trim();

  return (
    item.description.trim() === "" &&
    item.unitPrice.trim() === "" &&
    (quantity === "" || quantity === "1")
  );
}

export function parseCurrencyInputToCents(value: string) {
  const normalized = value.trim().replace(/,/g, "");

  if (!normalized) {
    return 0;
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return 0;
  }

  const parsed = Number(normalized);
  // Very long digit strings overflow Number to Infinity; fold to 0 like
  // other invalid display input instead of poisoning downstream totals.
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}

/**
 * Strict money parser for untrusted input. Returns `null` for anything that
 * is not a non-negative decimal amount with at most two decimals (blank input
 * means "no amount" and stays `0`) — unlike `parseCurrencyInputToCents`,
 * which folds bad input to `0` for display.
 */
export function parseQuoteMoneyAmountToCents(value: string): number | null {
  const normalized = value.trim().replace(/,/g, "");

  if (!normalized) {
    return 0;
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);

  if (!Number.isFinite(parsed)) {
    return null;
  }

  return Math.round(parsed * 100);
}

/**
 * Strict percentage parser for untrusted input. Returns `null` for anything
 * outside `0`–`100`, so the caller can reject the value instead of silently
 * treating it as zero. Only decimal notation is accepted: `Number()` would
 * also read `0x10` as 16, which the editor total (using decimal parsing)
 * would then disagree with.
 */
export function parseQuoteMoneyPercentage(value: string): number | null {
  const normalized = value.trim();

  if (!normalized) {
    return 0;
  }

  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);

  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
    return null;
  }

  return parsed;
}

export type QuoteMoneyInputType = "amount" | "percentage";

/**
 * Resolves the discount and tax amounts for a quote from the owner's raw
 * intent.
 *
 * The percentage → amount conversion lives here, on the server as well as in
 * the browser, so the persisted cents are always the ones the owner saw. The
 * server re-derives the amounts from the submitted intent rather than
 * trusting a total computed in the client.
 */
export function calculateQuoteDiscountAndTax(input: {
  subtotalInCents: number;
  discountValue: string;
  discountType: QuoteMoneyInputType;
  taxValue: string;
  taxType: QuoteMoneyInputType;
}) {
  const { subtotalInCents } = input;

  let parsedDiscount = 0;
  if (input.discountType === "percentage") {
    const percentage = parseQuoteMoneyPercentage(input.discountValue);
    if (percentage !== null && percentage > 0) {
      parsedDiscount = Math.round((subtotalInCents * percentage) / 100);
    }
  } else {
    parsedDiscount = parseCurrencyInputToCents(input.discountValue);
  }

  const discountInCents = Math.min(subtotalInCents, parsedDiscount);
  const taxableAmount = subtotalInCents - discountInCents;

  let parsedTax = 0;
  if (input.taxType === "percentage") {
    const percentage = parseQuoteMoneyPercentage(input.taxValue);
    if (percentage !== null && percentage > 0) {
      parsedTax = Math.round((taxableAmount * percentage) / 100);
    }
  } else {
    parsedTax = parseCurrencyInputToCents(input.taxValue);
  }

  const taxInCents = Math.max(0, parsedTax);

  return {
    discountInCents,
    taxInCents,
    totalInCents: subtotalInCents - discountInCents + taxInCents,
  };
}

/**
 * Parses the editor's quantity input the way the server does. A partially
 * numeric value such as `2abc` is rejected outright instead of being read as
 * `2`, so the live total never overstates what the server will accept.
 */
function parseEditorQuantity(value: string) {
  const normalized = value.trim();

  if (!/^\d+$/.test(normalized)) {
    return 0;
  }

  const parsed = Number.parseInt(normalized, 10);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function calculateQuoteEditorTotals(
  items: QuoteEditorLineItemValue[],
  discountValue: string,
  discountType: QuoteMoneyInputType = "amount",
  taxValue: string = "",
  taxType: QuoteMoneyInputType = "amount",
) {
  const subtotalInCents = items.reduce((sum, item) => {
    return (
      sum +
      parseEditorQuantity(item.quantity) * parseCurrencyInputToCents(item.unitPrice)
    );
  }, 0);

  return {
    subtotalInCents,
    ...calculateQuoteDiscountAndTax({
      subtotalInCents,
      discountValue,
      discountType,
      taxValue,
      taxType,
    }),
  };
}

