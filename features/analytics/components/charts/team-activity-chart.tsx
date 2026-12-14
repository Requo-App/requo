"use client";

import { useMemo, useState } from "react";

import { formatNumber } from "@/features/analytics/format";
import { chartStackSeries } from "@/features/analytics/lib/chart-theme";
import type { TeamData } from "@/features/analytics/types";

import { ANALYTICS_PLOT_HEIGHT } from "../primitives/plot-frame";
import type { AnalyticsTooltipSeries } from "./analytics-tooltip";
import { ChartSeriesToggles } from "./chart-series-legend";
import { SvgChart, type SvgChartDatum, type SvgChartSeries } from "./svg-chart";

const MAX_SERIES = 5;

/**
 * Stacked activity bars per member over the last six months. Members beyond
 * the top five roll into an "Others" series so the stack stays readable; the
 * legend toggles each series. The stack starts on the brand accent and steps
 * down through neutrals, so it never reads as a rainbow.
 */
export function TeamActivityChart({
  activity,
  ariaLabel,
}: {
  activity: TeamData["activitySeries"];
  ariaLabel: string;
}) {
  const [hidden, setHidden] = useState<string[]>([]);

  const series = useMemo(() => {
    const ranked = [...activity.members].sort(
      (a, b) =>
        b.counts.reduce((sum, value) => sum + value, 0) -
        a.counts.reduce((sum, value) => sum + value, 0),
    );
    const top = ranked.slice(0, MAX_SERIES);
    const rest = ranked.slice(MAX_SERIES);

    const entries = top.map((member, index) => ({
      key: member.userId,
      label: member.name,
      color: chartStackSeries(index),
      counts: member.counts,
    }));

    if (rest.length > 0) {
      const bucketCount = activity.bucketLabels.length;
      const counts = Array.from({ length: bucketCount }, (_, index) =>
        rest.reduce((sum, member) => sum + (member.counts[index] ?? 0), 0),
      );
      entries.push({
        key: "others",
        label: `Others (${rest.length})`,
        color: chartStackSeries(MAX_SERIES),
        counts,
      });
    }

    return entries;
  }, [activity]);

  const data: SvgChartDatum[] = activity.bucketLabels.map((label, index) => {
    const datum: SvgChartDatum = { label };
    for (const entry of series) {
      datum[entry.key] = entry.counts[index] ?? 0;
    }
    return datum;
  });

  const visible = series.filter((entry) => !hidden.includes(entry.key));

  const chartSeries: SvgChartSeries[] = visible.map((entry) => ({
    key: entry.key,
    label: entry.label,
    color: entry.color,
    kind: "bar",
    stackId: "activity",
  }));

  const tooltipSeries: AnalyticsTooltipSeries[] = visible.map((entry) => ({
    key: entry.key,
    label: entry.label,
    color: entry.color,
    format: (value) => formatNumber(value),
  }));

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <SvgChart
        data={data}
        series={chartSeries}
        ariaLabel={ariaLabel}
        height={ANALYTICS_PLOT_HEIGHT}
        integerTicks
        yTickFormat={(value) => formatNumber(value)}
        tooltipSeries={tooltipSeries}
      />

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
    </div>
  );
}
