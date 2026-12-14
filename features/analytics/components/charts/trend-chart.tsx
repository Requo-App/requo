"use client";

import { useMemo, useState } from "react";

import { formatMoney, formatNumber, formatPercent } from "@/features/analytics/format";
import { cn } from "@/lib/utils";

import { EmptyState } from "../primitives/empty-state";
import { ANALYTICS_PLOT_HEIGHT } from "../primitives/plot-frame";
import type { AnalyticsTooltipSeries } from "./analytics-tooltip";
import { ChartSeriesToggles } from "./chart-series-legend";
import { SvgChart, type SvgChartDatum, type SvgChartSeries } from "./svg-chart";

export type TrendPoint = {
  label: string;
  [key: string]: number | string | null | undefined;
};

export type TrendSeries = {
  /** Key on the datum. */
  key: string;
  label: string;
  color: string;
  /** Previous-period companion key; only read when comparing. */
  priorKey?: string;
  priorLabel?: string;
  /** How the tooltip renders the value. */
  format?: TrendValueFormat;
};

/** The value shapes a trend series can carry. */
export type TrendValueFormat = "number" | "money" | "percent";

function formatValue(
  value: number,
  kind: TrendValueFormat,
  currency: string,
): string {
  if (kind === "money") return formatMoney(Math.round(value), currency);
  if (kind === "percent") return formatPercent(value);
  return formatNumber(value);
}

/**
 * Bucketed trend chart.
 *
 * Count series are sparse, so the line is unsmoothed — a straight segment
 * never implies a value between two buckets. Only the primary series carries
 * the soft area fill; previous periods repeat as a 1px dashed neutral line.
 *
 * The axis domain comes from the data: a chart whose values are all zero
 * draws nothing and shows the empty state instead of a flat line on a
 * meaningless scale.
 */
export function TrendChart({
  points,
  series,
  showCompare = false,
  ariaLabel,
  height = ANALYTICS_PLOT_HEIGHT,
  emptyLabel = "No activity in this period.",
  currency = "USD",
  className,
}: {
  points: TrendPoint[];
  series: TrendSeries[];
  showCompare?: boolean;
  ariaLabel: string;
  /** Plot height in pixels. */
  height?: number;
  emptyLabel?: string;
  /** Business currency, used when a series carries money. */
  currency?: string;
  className?: string;
}) {
  const [hidden, setHidden] = useState<string[]>([]);

  const visibleSeries = useMemo(
    () => series.filter((entry) => !hidden.includes(entry.key)),
    [series, hidden],
  );

  const data: SvgChartDatum[] = useMemo(
    () =>
      points.map((point) => {
        const datum: SvgChartDatum = { label: point.label };
        for (const entry of series) {
          const value = point[entry.key];
          datum[entry.key] = typeof value === "number" ? value : null;
          if (showCompare && entry.priorKey) {
            const prior = point[entry.priorKey];
            datum[entry.priorKey] = typeof prior === "number" ? prior : null;
          }
        }
        return datum;
      }),
    [points, series, showCompare],
  );

  const hasData = useMemo(
    () =>
      data.some((datum) =>
        series.some((entry) => {
          const value = datum[entry.key];
          return typeof value === "number" && value !== 0;
        }),
      ),
    [data, series],
  );

  const chartSeries: SvgChartSeries[] = visibleSeries.map((entry, index) => ({
    key: entry.key,
    label: entry.label,
    color: entry.color,
    kind: index === 0 ? "area" : "line",
  }));

  if (showCompare) {
    for (const entry of visibleSeries) {
      if (!entry.priorKey) continue;
      chartSeries.push({
        key: entry.priorKey,
        label: entry.priorLabel ?? `${entry.label} (previous)`,
        color: "var(--muted-foreground)",
        kind: "line",
        dashed: true,
      });
    }
  }

  const tooltipSeries: AnalyticsTooltipSeries[] = visibleSeries.map((entry) => ({
    key: entry.key,
    label: entry.label,
    color: entry.color,
    format: (value) => formatValue(value, entry.format ?? "number", currency),
    priorKey: showCompare ? entry.priorKey : undefined,
    priorLabel: entry.priorLabel,
  }));

  if (!hasData) {
    return <EmptyState label={emptyLabel} className={className} />;
  }

  return (
    <div className={cn("flex min-w-0 flex-1 flex-col gap-3", className)}>
      <SvgChart
        data={data}
        series={chartSeries}
        ariaLabel={ariaLabel}
        height={height}
        integerTicks
        yTickFormat={(value) => formatNumber(value)}
        tooltipSeries={tooltipSeries}
      />

      {series.length > 1 ? (
        <ChartSeriesToggles
          items={series.map((entry) => ({
            key: entry.key,
            label: entry.label,
            color: entry.color,
          }))}
          hidden={hidden}
          onToggle={(key) =>
            setHidden((current) =>
              current.includes(key)
                ? current.filter((entry) => entry !== key)
                : [...current, key],
            )
          }
        />
      ) : null}
    </div>
  );
}
