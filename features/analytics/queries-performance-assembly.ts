/**
 * Performance payload assembly: pure builders that shape timing metrics,
 * the quote funnel, win-rate rankings, and expiring/discount/value
 * summaries from already-fetched rows.
 *
 * Extracted from `queries-performance.ts`, which keeps data fetching and
 * composition.
 */

import type {
  AnalyticsFunnelStep,
  AnalyticsRankedItem,
  AnalyticsTimingMetric,
} from "@/features/analytics/types";
import { getBusinessQuotesPath } from "@/features/businesses/routes";

import { num, rate } from "./queries-shared";
import type { getOverviewPeriodRows } from "./queries-shared";
import type { getTimingForWindow } from "./queries-timing";
import type {
  getExpiringQuoteRows,
  getInvoiceValueRows,
  getQuoteDiscountRows,
  getQuoteValueRows,
} from "./queries-performance-sql";

type TimingData = Awaited<ReturnType<typeof getTimingForWindow>>;
type OverviewPeriodData = Awaited<ReturnType<typeof getOverviewPeriodRows>>;

export function buildTimingMetrics(
  currentTiming: TimingData,
  priorTiming: TimingData | null,
): AnalyticsTimingMetric[] {
  return [
    {
      key: "first-response",
      label: "First response",
      description: "Inquiry submitted → first team response.",
      hours: currentTiming.avgFirstResponseHours,
      priorHours: priorTiming?.avgFirstResponseHours ?? null,
    },
    {
      key: "time-to-quote",
      label: "Time to quote",
      description: "Inquiry submitted → first quote drafted.",
      hours: currentTiming.avgTimeToQuoteHours,
      priorHours: priorTiming?.avgTimeToQuoteHours ?? null,
    },
    {
      key: "time-to-view",
      label: "Time to view",
      description: "Quote sent → customer opened it.",
      hours: currentTiming.avgTimeToViewHours,
      priorHours: priorTiming?.avgTimeToViewHours ?? null,
    },
    {
      key: "time-to-decision",
      label: "Time to decision",
      description: "Quote sent → customer accepted or declined.",
      hours: currentTiming.avgTimeToDecisionHours,
      priorHours: priorTiming?.avgTimeToDecisionHours ?? null,
    },
  ];
}

export function buildQuoteFunnel(
  current: Pick<
    OverviewPeriodData,
    "quotesSent" | "quotesViewed" | "quotesResponded" | "quotesAccepted"
  >,
  businessSlug: string,
): AnalyticsFunnelStep[] {
  return [
    {
      key: "sent",
      label: "Sent",
      count: current.quotesSent,
      href: `${getBusinessQuotesPath(businessSlug)}?status=sent`,
    },
    {
      key: "viewed",
      label: "Viewed",
      count: current.quotesViewed,
      href: `${getBusinessQuotesPath(businessSlug)}?status=sent`,
    },
    {
      key: "responded",
      label: "Responded",
      count: current.quotesResponded,
      href: `${getBusinessQuotesPath(businessSlug)}?status=rejected`,
    },
    {
      key: "accepted",
      label: "Accepted",
      count: current.quotesAccepted,
      href: `${getBusinessQuotesPath(businessSlug)}?status=accepted`,
    },
  ];
}

export function toWinRateItems(
  rows: Array<{
    label: string;
    sent: string | number;
    accepted: string | number;
    decided: string | number;
  }>,
  businessSlug: string,
): AnalyticsRankedItem[] {
  return rows.map((row) => {
    const accepted = num(row.accepted);
    const decided = num(row.decided);
    const winRate = rate(accepted, decided);
    return {
      label: row.label,
      count: Math.round(winRate * 100),
      detail: `${accepted} won of ${decided} decided`,
      share: winRate,
      href: `${getBusinessQuotesPath(businessSlug)}?status=accepted`,
    };
  });
}

export function buildExpiringSummary(
  expiringRows: Awaited<ReturnType<typeof getExpiringQuoteRows>>,
) {
  return {
    count: num(expiringRows[0]?.count),
    valueInCents: num(expiringRows[0]?.value),
  };
}

export function buildDiscountSummary(
  discountRows: Awaited<ReturnType<typeof getQuoteDiscountRows>>,
) {
  const discount = discountRows[0];
  const subtotal = num(discount?.subtotal);
  return {
    quotedCount: num(discount?.quoted),
    discountedCount: num(discount?.discounted),
    totalDiscountInCents: num(discount?.discount),
    averageDiscountPercent: subtotal > 0 ? rate(num(discount?.discount), subtotal) * 100 : 0,
  };
}

export function buildValueSummary(
  current: Pick<OverviewPeriodData, "quotedValueInCents" | "revenueWonInCents">,
  valueRows: Awaited<ReturnType<typeof getQuoteValueRows>>,
  invoiceValueRows: Awaited<ReturnType<typeof getInvoiceValueRows>>,
) {
  const value = valueRows[0];
  const invoiceValue = invoiceValueRows[0];
  return {
    quotedInCents: current.quotedValueInCents,
    acceptedInCents: current.revenueWonInCents,
    rejectedInCents: num(value?.rejected),
    expiredInCents: num(value?.expired),
    averageAcceptedInCents: num(value?.avg_accepted),
    averageInvoiceInCents: num(invoiceValue?.average),
    taxInCents: num(invoiceValue?.tax),
  };
}
