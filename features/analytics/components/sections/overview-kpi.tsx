/** Overview KPI section: stat builder and KPI strip rendering. */

import {
  formatDuration,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPointsDelta,
  formatRelativeDelta,
  formatSpeedDelta,
  getDeltaSentiment,
} from "@/features/analytics/format";
import { averageWonInCents } from "@/features/analytics/lib/kpi";
import type { AnalyticsWindow } from "@/features/analytics/lib/window";
import type { OverviewData } from "@/features/analytics/types";

import {
  AnalyticsKpiStrip,
} from "../primitives/analytics-section";
import { AnalyticsKpiCard, type AnalyticsKpiStat } from "../kpi/analytics-kpi-card";
import type { OverviewSectionProps } from "./overview";
import { hasWindowActivity } from "./overview-guard";

function buildKpiStats(
  data: OverviewData,
  window: AnalyticsWindow,
  businessSlug: string,
): AnalyticsKpiStat[] {
  const { current, prior, series, currency, firstResponse } = data;
  const compare = prior !== null;
  const caption = compare ? "vs previous period" : window.label;

  const inquiriesDelta = compare
    ? formatRelativeDelta(current.inquiries, prior.inquiries, (value) =>
        formatNumber(value),
      )
    : null;
  const quotesDelta = compare
    ? formatRelativeDelta(current.quotesSent, prior.quotesSent, (value) =>
        formatNumber(value),
      )
    : null;
  const winRateDelta = compare
    ? formatPointsDelta(current.winRate, prior.winRate)
    : null;
  const revenueDelta = compare
    ? formatRelativeDelta(
        current.revenueWonInCents,
        prior.revenueWonInCents,
        (value) => formatMoney(value, currency),
      )
    : null;

  // Won value and the quote count behind it come from the same population:
  // quotes accepted inside the selected period.
  const avgWon = averageWonInCents(
    current.revenueWonInCents,
    current.quotesWon,
  );
  const priorAvgWon = prior
    ? averageWonInCents(prior.revenueWonInCents, prior.quotesWon)
    : 0;
  const avgWonDelta = compare
    ? formatRelativeDelta(avgWon, priorAvgWon, (value) =>
        formatMoney(value, currency),
      )
    : null;

  const responseDelta = compare
    ? formatSpeedDelta(firstResponse.hours, data.priorFirstResponse?.hours ?? null)
    : null;

  // The average only covers the inquiries that got a reply — say so.
  const responseCaption =
    firstResponse.total > 0
      ? `${formatNumber(firstResponse.answered)} of ${formatNumber(firstResponse.total)} answered`
      : caption;

  return [
    {
      key: "inquiries",
      label: "Inquiries",
      value: formatNumber(current.inquiries),
      href: `/${businessSlug}/inquiries`,
      hint: "Customer requests submitted through your service page in the selected period.",
      delta: inquiriesDelta?.label,
      deltaDirection: inquiriesDelta?.direction,
      deltaSentiment: inquiriesDelta
        ? getDeltaSentiment(inquiriesDelta.direction)
        : undefined,
      caption,
      sparkline: series.map((point) => point.inquiries),
      sparklineLabel: "Inquiries per bucket",
    },
    {
      key: "quotes-sent",
      label: "Quotes sent",
      value: formatNumber(current.quotesSent),
      href: `/${businessSlug}/quotes?status=sent`,
      hint: "Quotes marked as sent during the selected period.",
      delta: quotesDelta?.label,
      deltaDirection: quotesDelta?.direction,
      deltaSentiment: quotesDelta
        ? getDeltaSentiment(quotesDelta.direction)
        : undefined,
      caption,
      sparkline: series.map((point) => point.quotesSent),
      sparklineLabel: "Quotes sent per bucket",
    },
    {
      key: "win-rate",
      label: "Win rate",
      value: formatPercent(current.winRate),
      caption,
      hint: "Accepted quotes ÷ decided quotes (accepted + rejected + expired) sent in the period.",
      delta: winRateDelta?.label,
      deltaDirection: winRateDelta?.direction,
      deltaSentiment: winRateDelta
        ? getDeltaSentiment(winRateDelta.direction)
        : undefined,
    },
    {
      key: "revenue-won",
      label: "Revenue won",
      value: formatMoney(current.revenueWonInCents, currency),
      href: `/${businessSlug}/quotes?status=accepted`,
      caption,
      hint: "Total value of quotes accepted in the selected period, including quotes sent before it.",
      delta: revenueDelta?.label,
      deltaDirection: revenueDelta?.direction,
      deltaSentiment: revenueDelta
        ? getDeltaSentiment(revenueDelta.direction)
        : undefined,
      sparkline: series.map((point) => point.revenueInCents),
      sparklineLabel: "Revenue won per bucket",
    },
    {
      key: "avg-won-deal",
      label: "Avg won deal",
      value: formatMoney(avgWon, currency),
      caption,
      hint: "Won value ÷ quotes accepted in the selected period.",
      delta: avgWonDelta?.label,
      deltaDirection: avgWonDelta?.direction,
      deltaSentiment: avgWonDelta
        ? getDeltaSentiment(avgWonDelta.direction)
        : undefined,
    },
    {
      key: "first-response",
      label: "First response",
      value: formatDuration(firstResponse.hours),
      caption: compare ? `${responseCaption} · ${caption}` : responseCaption,
      hint: "Average time from an inquiry being submitted to the first team response. Lower is better. Counts only the inquiries that got a reply.",
      delta: responseDelta?.label,
      deltaDirection: responseDelta?.direction,
      deltaSentiment: responseDelta
        ? getDeltaSentiment(responseDelta.direction, true)
        : undefined,
    },
  ];
}

export async function OverviewKpiSection(props: OverviewSectionProps) {
  const data = await props.dataPromise;
  if (!hasWindowActivity(data)) return null;

  const stats = buildKpiStats(data, props.window, props.businessSlug);

  return (
    <AnalyticsKpiStrip>
      {stats.map((stat) => (
        <AnalyticsKpiCard key={stat.key} stat={stat} />
      ))}
    </AnalyticsKpiStrip>
  );
}
