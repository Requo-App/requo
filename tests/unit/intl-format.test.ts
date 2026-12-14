import { describe, it, expect } from "vite-plus/test";

import {
  clearIntlFormatterCaches,
  formatIsoCalendarDate,
  getCachedCurrencyFormat,
  getCachedDateTimeFormat,
  getCachedNumberFormat,
} from "@/lib/intl-format";
import { formatQuoteDate } from "@/features/quotes/utils";

describe("lib/intl-format — formatIsoCalendarDate", () => {
  it("formats real calendar dates without a timezone shift", () => {
    expect(formatIsoCalendarDate("2026-01-15")).toBe("Jan 15, 2026");
    expect(formatIsoCalendarDate("2026-12-01")).toBe("Dec 1, 2026");
    expect(formatIsoCalendarDate("2024-02-29")).toBe("Feb 29, 2024");
  });

  it("rejects dates that do not exist instead of rolling them over", () => {
    expect(formatIsoCalendarDate("2025-02-29")).toBeNull();
    expect(formatIsoCalendarDate("2026-04-31")).toBeNull();
    expect(formatIsoCalendarDate("2026-13-01")).toBeNull();
    expect(formatIsoCalendarDate("2026-00-10")).toBeNull();
    expect(formatIsoCalendarDate("2026-01-00")).toBeNull();
    expect(formatIsoCalendarDate("2026-01-32")).toBeNull();
  });

  it("rejects non-calendar-date strings", () => {
    expect(formatIsoCalendarDate("")).toBeNull();
    expect(formatIsoCalendarDate("2026-1-5")).toBeNull();
    expect(formatIsoCalendarDate("2026-01-15T00:00:00Z")).toBeNull();
    expect(formatIsoCalendarDate("not-a-date")).toBeNull();
  });

  it("keeps two-digit years literal", () => {
    expect(formatIsoCalendarDate("0099-12-31")).toBe("Dec 31, 99");
  });

  it("defers year zero to Intl, which has no year zero", () => {
    expect(formatIsoCalendarDate("0000-01-01")).toBeNull();
    expect(formatQuoteDate("0000-01-01")).toBe("Jan 1, 1");
  });
});

describe("lib/intl-format — cached formatters", () => {
  it("reuses a formatter for identical options", () => {
    const first = getCachedDateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const second = getCachedDateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    expect(second).toBe(first);
  });

  it("keys the number cache by currency", () => {
    const usd = getCachedNumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    });
    const eur = getCachedNumberFormat("en-US", {
      style: "currency",
      currency: "EUR",
    });

    expect(usd.format(1)).not.toBe(eur.format(1));
    expect(
      getCachedNumberFormat("en-US", { style: "currency", currency: "USD" }),
    ).toBe(usd);
  });

  it("reuses currency formatters and respects fraction digits", () => {
    const twoDigits = getCachedCurrencyFormat("en-US", "USD");
    const zeroDigits = getCachedCurrencyFormat("en-US", "USD", {
      minimumFractionDigits: 0,
    });

    expect(getCachedCurrencyFormat("en-US", "USD")).toBe(twoDigits);
    expect(twoDigits.format(12.5)).toBe("$12.50");
    expect(zeroDigits.format(12.5)).toBe("$13");
  });

  it("clears both caches without changing output", () => {
    const before = getCachedDateTimeFormat("en-US", { dateStyle: "medium" });
    clearIntlFormatterCaches();
    const after = getCachedDateTimeFormat("en-US", { dateStyle: "medium" });

    expect(after).not.toBe(before);
    expect(after.format(new Date("2026-01-15T12:00:00Z"))).toBe(
      before.format(new Date("2026-01-15T12:00:00Z")),
    );
  });
});

describe("features/quotes/utils — formatQuoteDate", () => {
  it("formats date-only strings as calendar dates", () => {
    expect(formatQuoteDate("2026-03-15")).toBe("Mar 15, 2026");
    expect(formatQuoteDate("2024-02-29")).toBe("Feb 29, 2024");
  });

  it("formats Date objects with the shared cached formatter", () => {
    expect(formatQuoteDate(new Date(2026, 2, 15))).toBe("Mar 15, 2026");
  });

  it("keeps the existing fallback for unparseable values", () => {
    expect(formatQuoteDate("not-a-date")).toBe("Set a date");
    expect(formatQuoteDate(new Date("not-a-date"))).toBe("Set a date");
  });
});
