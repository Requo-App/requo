/**
 * Overview tab: attention items, receivables, usage meters, and the composed overview payload.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import {
  getBusinessAnalyticsCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import {
  type AnalyticsWindow,
} from "@/features/analytics/lib/window";
import {
  getBusinessInquiriesPath,
  getBusinessQuotesPath,
} from "@/features/businesses/routes";
import type {
  AnalyticsFunnelStep,
  AnalyticsOutcomeSlice,
  OverviewData,
  OverviewPeriod,
} from "@/features/analytics/types";

import { rate, buildSeries, getOverviewPeriodRows, windowCacheSuffix } from "./queries-shared";
import { getAnalyticsBusinessMetaUncached } from "./queries-meta";
import { getFirstResponseMetric, getArAging } from "./queries-timing";

import { getReceivablesSnapshot } from "./queries-overview-receivables";
import { getOverviewAttention } from "./queries-overview-attention";
import { getOverviewUsageMeters } from "./queries-overview-usage";

function emptyOverviewPeriod(): OverviewPeriod {
  return {
    visitors: 0,
    formViews: 0,
    inquiries: 0,
    inquiriesWithQuote: 0,
    quotesSent: 0,
    quotesViewed: 0,
    quotesResponded: 0,
    quotesAccepted: 0,
    quotesRejected: 0,
    quotesExpired: 0,
    winRate: 0,
    acceptanceRate: 0,
    revenueWonInCents: 0,
    quotesWon: 0,
    quotedValueInCents: 0,
    collectedInCents: 0,
    invoicedInCents: 0,
    acceptedValueInCents: 0,
    rejectedValueInCents: 0,
    expiredValueInCents: 0,
  };
}

async function computeOverviewData(
  businessId: string,
  businessSlug: string,
  window: AnalyticsWindow,
): Promise<OverviewData> {
  const meta = await getAnalyticsBusinessMetaUncached(businessId);

  const [
    current,
    prior,
    series,
    receivables,
    arAging,
    attention,
    usage,
    firstResponse,
    priorFirstResponse,
  ] = await Promise.all([
    getOverviewPeriodRows(businessId, window.since, window.until),
    window.comparison
      ? getOverviewPeriodRows(businessId, window.comparison.since, window.comparison.until)
      : Promise.resolve(null),
    buildSeries(businessId, window),
    getReceivablesSnapshot(businessId),
    getArAging(businessId),
    getOverviewAttention(businessId, businessSlug),
    getOverviewUsageMeters(businessId, meta.plan),
    getFirstResponseMetric(businessId, window.since, window.until),
    window.comparison
      ? getFirstResponseMetric(
          businessId,
          window.comparison.since,
          window.comparison.until,
        )
      : Promise.resolve(null),
  ]);

  const period = prior ?? emptyOverviewPeriod();

  const funnel: AnalyticsFunnelStep[] = [
    {
      key: "visitors",
      label: "Visitors",
      count: current.visitors,
      href: null,
    },
    {
      key: "inquiries",
      label: "Inquiries",
      count: current.inquiries,
      href: getBusinessInquiriesPath(businessSlug),
    },
    {
      key: "quotes-sent",
      label: "Quotes sent",
      count: current.quotesSent,
      href: `${getBusinessQuotesPath(businessSlug)}?status=sent`,
    },
    {
      key: "won",
      label: "Won",
      count: current.quotesAccepted,
      href: `${getBusinessQuotesPath(businessSlug)}?status=accepted`,
    },
  ];

  const openQuotes = Math.max(
    current.quotesSent - current.quotesAccepted - current.quotesRejected - current.quotesExpired,
    0,
  );
  const outcomeTotal =
    current.quotesAccepted + current.quotesRejected + current.quotesExpired + openQuotes;
  const outcomes: AnalyticsOutcomeSlice[] = [
    {
      key: "accepted",
      label: "Accepted",
      count: current.quotesAccepted,
      share: rate(current.quotesAccepted, outcomeTotal),
      valueInCents: current.acceptedValueInCents,
    },
    {
      key: "open",
      label: "Awaiting decision",
      count: openQuotes,
      share: rate(openQuotes, outcomeTotal),
    },
    {
      key: "rejected",
      label: "Rejected",
      count: current.quotesRejected,
      share: rate(current.quotesRejected, outcomeTotal),
      valueInCents: current.rejectedValueInCents,
    },
    {
      key: "expired",
      label: "Expired",
      count: current.quotesExpired,
      share: rate(current.quotesExpired, outcomeTotal),
      valueInCents: current.expiredValueInCents,
    },
  ];

  return {
    currency: meta.currency,
    current,
    prior: window.comparison ? period : null,
    firstResponse,
    priorFirstResponse,
    series,
    funnel,
    outcomes,
    receivables,
    arAging,
    attention: attention.attention,
    usage,
    hasAnyActivity:
      current.inquiries > 0 ||
      current.invoicedInCents > 0 ||
      current.quotesSent > 0 ||
      current.visitors > 0 ||
      receivables.outstandingCount > 0 ||
      attention.followUpsPending > 0,
  };
}

export async function getOverviewData({
  businessId,
  businessSlug,
  window,
}: {
  businessId: string;
  businessSlug: string;
  window: AnalyticsWindow;
}): Promise<OverviewData> {
  const suffix = windowCacheSuffix(window);

  if (window.preset === "custom") {
    return withCircuitBreaker(`analytics:overview:${businessId}:${suffix}`, () =>
      computeOverviewData(businessId, businessSlug, window),
    );
  }

  return withCircuitBreaker(`analytics:overview:${businessId}:${suffix}`, () =>
    getOverviewDataCached(businessId, businessSlug, window),
  );
}

async function getOverviewDataCached(
  businessId: string,
  businessSlug: string,
  window: AnalyticsWindow,
): Promise<OverviewData> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(
    ...getBusinessAnalyticsCacheTags(businessId, `overview:${windowCacheSuffix(window)}`),
  );

  return computeOverviewData(businessId, businessSlug, window);
}

