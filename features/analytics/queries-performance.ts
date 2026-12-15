/**
 * Performance tab: referrers, campaigns, services, collections, payment mix, repeat business, goals, benchmarks, annotations.
 *
 * Row queries live in the `queries-performance-*` sibling modules;
 * this file composes them into the performance payload.
 */
import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import {
  getBusinessAnalyticsCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import type { PlanTier } from "@/lib/plans/plans";
import {
  type AnalyticsWindow,
} from "@/features/analytics/lib/window";
import type {
  PerformanceData,
} from "@/features/analytics/types";

import { rate, buildSeries, getOverviewPeriodRows, getBenchmarkRows, getSizeTierForBusiness, windowCacheSuffix } from "./queries-shared";
import { getAnalyticsBusinessMetaUncached } from "./queries-meta";
import { getTimingForWindow, getQuoteAging, getArAging } from "./queries-timing";

import { getReferrerSources, getCampaignRows } from "./queries-performance-acquisition";
import { getServiceRows } from "./queries-performance-services";
import { getCollectionsData, getPaymentMix, getRepeatBusiness, getTopCustomers } from "./queries-performance-revenue";
import { getGoalRows, getScheduledReportRows, getAnnotationRows } from "./queries-performance-goals";
import {
  buildDiscountSummary,
  buildExpiringSummary,
  buildQuoteFunnel,
  buildTimingMetrics,
  buildValueSummary,
  toWinRateItems,
} from "./queries-performance-assembly";
import { getExpiringQuoteRows, getQuoteDiscountRows, getQuoteValueRows, getInvoiceValueRows, getWinRateServiceRows, getWinRateSourceRows } from "./queries-performance-sql";

async function computePerformanceData({
  businessId,
  businessSlug,
  window,
  plan,
}: {
  businessId: string;
  businessSlug: string;
  window: AnalyticsWindow;
  plan: PlanTier;
}): Promise<PerformanceData> {
  const meta = await getAnalyticsBusinessMetaUncached(businessId);
  const comparison = window.comparison;

  const [
    current,
    currentTiming,
    priorTiming,
    series,
    sources,
    campaigns,
    servicePerformance,
    aging,
    arAging,
    collections,
    paymentMix,
    repeat,
    topCustomers,
    expiringRows,
    discountRows,
    valueRows,
    invoiceValueRows,
    winRateServiceRows,
    winRateSourceRows,
    annotations,
    scheduledReports,
  ] = await Promise.all([
    getOverviewPeriodRows(businessId, window.since, window.until),
    getTimingForWindow(businessId, window.since, window.until),
    comparison
      ? getTimingForWindow(businessId, comparison.since, comparison.until)
      : Promise.resolve(null),
    buildSeries(businessId, window),
    getReferrerSources(businessId, window.since, window.until),
    getCampaignRows(businessId, window.since, window.until),
    getServiceRows(businessId, businessSlug, window.since, window.until),
    getQuoteAging(businessId),
    getArAging(businessId),
    getCollectionsData(businessId, window.since, window.until),
    getPaymentMix(businessId, window.since, window.until),
    getRepeatBusiness(businessId, window.since, window.until),
    getTopCustomers(businessId, businessSlug, window.since, window.until),
    getExpiringQuoteRows(businessId),
    getQuoteDiscountRows(businessId, window),
    getQuoteValueRows(businessId, window),
    getInvoiceValueRows(businessId, window),
    getWinRateServiceRows(businessId, window),
    getWinRateSourceRows(businessId, window),
    getAnnotationRows(businessId, window.since, window.until),
    getScheduledReportRows(businessId),
  ]);

  const timing = buildTimingMetrics(currentTiming, priorTiming);
  const quoteFunnel = buildQuoteFunnel(current, businessSlug);

  const benchmarks = await getBenchmarkRows({
    industryCategory: meta.industryCategory,
    sizeTier: plan === "business" ? await getSizeTierForBusiness(businessId) : null,
    own: {
      formConversionRate: rate(current.quotesSent, current.inquiries),
      quoteAcceptanceRate: current.acceptanceRate,
      avgResponseHours: currentTiming.avgTimeToQuoteHours,
    },
  });

  const goals = await getGoalRows(businessId, current, currentTiming);

  return {
    currency: meta.currency,
    series,
    sources,
    campaigns,
    services: servicePerformance,
    timing,
    quoteFunnel,
    aging,
    expiring: buildExpiringSummary(expiringRows),
    discounts: buildDiscountSummary(discountRows),
    values: buildValueSummary(current, valueRows, invoiceValueRows),
    winRates: {
      byService: toWinRateItems(winRateServiceRows, businessSlug),
      bySource: toWinRateItems(winRateSourceRows, businessSlug),
    },
    arAging,
    collections,
    paymentMix,
    repeat,
    topCustomers,
    benchmarks,
    annotations,
    goals,
    scheduledReports,
    hasData:
      current.inquiries > 0 ||
      current.quotesSent > 0 ||
      current.visitors > 0 ||
      current.invoicedInCents > 0,
  };
}

export async function getPerformanceData({
  businessId,
  businessSlug,
  window,
  plan,
}: {
  businessId: string;
  businessSlug: string;
  window: AnalyticsWindow;
  plan: PlanTier;
}): Promise<PerformanceData> {
  const suffix = windowCacheSuffix(window);

  if (window.preset === "custom") {
    return withCircuitBreaker(`analytics:performance:${businessId}:${suffix}`, () =>
      computePerformanceData({ businessId, businessSlug, window, plan }),
    );
  }

  return withCircuitBreaker(`analytics:performance:${businessId}:${suffix}`, () =>
    getPerformanceDataCached({ businessId, businessSlug, window, plan }),
  );
}

async function getPerformanceDataCached({
  businessId,
  businessSlug,
  window,
  plan,
}: {
  businessId: string;
  businessSlug: string;
  window: AnalyticsWindow;
  plan: PlanTier;
}): Promise<PerformanceData> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(
    ...getBusinessAnalyticsCacheTags(businessId, `performance:${windowCacheSuffix(window)}`),
  );

  return computePerformanceData({ businessId, businessSlug, window, plan });
}
