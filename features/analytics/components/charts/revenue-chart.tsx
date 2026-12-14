"use client";

import { useMemo } from "react";

import { formatMoney } from "@/features/analytics/format";

import { EmptyState } from "../primitives/empty-state";
import { ANALYTICS_PLOT_HEIGHT } from "../primitives/plot-frame";
import type { AnalyticsTooltipSeries } from "./analytics-tooltip";
import { SvgChart, type SvgChartDatum, type SvgChartSeries } from "./svg-chart";

export type RevenuePoint = {
  label: string;
  /** Won value for the bucket, in cents. */
  revenueInCents: number;
  /** Accepted quotes in the bucket. */
  quotesAccepted: number;
};

/**
 * Revenue trend: bars for the won value in each bucket, with the average
 * accepted deal as a thin line over them. Money is formatted in the business
 * currency everywhere — compact on the axis, exact in the tooltip.
 */
export function RevenueChart({
  points,
  currency,
  ariaLabel,
  height = ANALYTICS_PLOT_HEIGHT,
  emptyLabel = "No won revenue in this period.",
  className,
}: {
  points: RevenuePoint[];
  currency: string;
  ariaLabel: string;
  height?: number;
  emptyLabel?: string;
  className?: string;
}) {
  const data: SvgChartDatum[] = useMemo(
    () =>
      points.map((point) => ({
        label: point.label,
        revenue: point.revenueInCents / 100,
        avgDeal:
          point.quotesAccepted > 0
            ? point.revenueInCents / point.quotesAccepted / 100
            : null,
      })),
    [points],
  );

  const hasData = data.some((point) => (point.revenue as number) !== 0);

  const series: SvgChartSeries[] = [
    { key: "revenue", label: "Revenue won", color: "var(--chart-series-1)", kind: "bar" },
    { key: "avgDeal", label: "Avg deal", color: "var(--chart-series-2)", kind: "line" },
  ];

  const tooltipSeries: AnalyticsTooltipSeries[] = series.map((entry) => ({
    key: entry.key,
    label: entry.label ?? entry.key,
    color: entry.color,
    format: (value) => formatMoney(Math.round(value * 100), currency),
  }));

  if (!hasData) {
    return <EmptyState label={emptyLabel} className={className} />;
  }

  return (
    <div className={className}>
      <SvgChart
        data={data}
        series={series}
        ariaLabel={ariaLabel}
        height={height}
        integerTicks
        yTickFormat={(value) =>
          formatMoney(Math.round(value * 100), currency, { compact: true })
        }
        tooltipSeries={tooltipSeries}
      />
    </div>
  );
}
