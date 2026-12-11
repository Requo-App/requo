/** Analytics daily-series loading: rollup dailies, live-day synthesis, and series assembly. */
import "server-only";

import {
  buildAnalyticsBuckets,
  formatBucketLabel,
  type AnalyticsWindow,
} from "@/features/analytics/lib/window";
import { formatDayLabel, formatMonthLabel } from "@/features/analytics/format";
import type {
  AnalyticsSeriesPoint,
} from "@/features/analytics/types";
import { toIso, todayStartUtc } from "./queries-shared";
import {
  emptyDailyRow,
  loadLiveDayDaily,
  loadRollupDailies,
  type DailyMetricRow,
} from "./queries-shared-series-loaders";

export { emptyDailyRow } from "./queries-shared-series-loaders";
import { fillMissingRollupDays } from "./queries-shared-series-fill";

export function sumDailies(
  buckets: ReturnType<typeof buildAnalyticsBuckets>,
  dailies: Map<string, DailyMetricRow>,
): DailyMetricRow[] {
  return buckets.map((bucket) => {
    const startIso = toIso(bucket.start);
    const endIso = toIso(bucket.end);
    const sum = emptyDailyRow(bucket.key);

    for (const daily of dailies.values()) {
      if (daily.date >= startIso && daily.date < endIso) {
        sum.formViews += daily.formViews;
        sum.uniqueVisitors += daily.uniqueVisitors;
        sum.inquirySubmissions += daily.inquirySubmissions;
        sum.quotesSent += daily.quotesSent;
        sum.quotesAccepted += daily.quotesAccepted;
        sum.quotesRejected += daily.quotesRejected;
        sum.revenueCents += daily.revenueCents;
      }
    }

    return sum;
  });
}

export async function buildSeries(
  businessId: string,
  window: AnalyticsWindow,
): Promise<AnalyticsSeriesPoint[]> {
  const currentBuckets = buildAnalyticsBuckets(window);
  const currentDailies = await loadRollupDailies(
    businessId,
    toIso(window.since),
    toIso(window.until),
  );
  await fillMissingRollupDays(
    businessId,
    window.since,
    window.until,
    currentDailies,
  );

  const today = todayStartUtc();
  const todayIso = toIso(today);
  if (todayIso >= toIso(window.since) && todayIso < toIso(window.until)) {
    currentDailies.set(todayIso, await loadLiveDayDaily(businessId, today));
  }

  const currentSums = sumDailies(currentBuckets, currentDailies);

  let priorSums: DailyMetricRow[] | null = null;
  if (window.comparison) {
    const priorWindow = {
      since: window.comparison.since,
      until: window.comparison.until,
      bucket: window.bucket,
    };
    const priorBuckets = buildAnalyticsBuckets(priorWindow);
    const priorDailies = await loadRollupDailies(
      businessId,
      toIso(priorWindow.since),
      toIso(priorWindow.until),
    );
    await fillMissingRollupDays(
      businessId,
      priorWindow.since,
      priorWindow.until,
      priorDailies,
    );
    priorSums = sumDailies(priorBuckets, priorDailies);
  }

  return currentBuckets.map((bucket, index) => {
    const current = currentSums[index] ?? emptyDailyRow(bucket.key);
    const prior = priorSums?.[index] ?? null;

    return {
      key: bucket.key,
      label: formatBucketLabel(bucket.key, window.bucket, {
        day: formatDayLabel,
        month: formatMonthLabel,
      }),
      visitors: current.uniqueVisitors,
      formViews: current.formViews,
      inquiries: current.inquirySubmissions,
      quotesSent: current.quotesSent,
      quotesAccepted: current.quotesAccepted,
      quotesRejected: current.quotesRejected,
      revenueInCents: current.revenueCents,
      priorVisitors: prior ? prior.uniqueVisitors : null,
      priorInquiries: prior ? prior.inquirySubmissions : null,
      priorQuotesSent: prior ? prior.quotesSent : null,
      priorRevenueInCents: prior ? prior.revenueCents : null,
    };
  });
}

