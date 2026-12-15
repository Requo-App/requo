"use client";

import { formatPercent } from "@/features/analytics/format";
import type { FollowUpEffectivenessData } from "@/features/analytics/types";

import { ANALYTICS_PLOT_HEIGHT } from "../primitives/plot-frame";
import type { AnalyticsTooltipSeries } from "./analytics-tooltip";
import { SvgChart, type SvgChartDatum, type SvgChartSeries } from "./svg-chart";

/**
 * With vs without follow-up: the operations headline. Grouped bars compare
 * response and acceptance rates side by side; the card's table carries the
 * cohort sizes so a rate never floats free of its denominator.
 */
export function FollowUpComparisonChart({
  effectiveness,
  ariaLabel,
}: {
  effectiveness: FollowUpEffectivenessData;
  ariaLabel: string;
}) {
  const data: SvgChartDatum[] = [
    {
      label: "Response rate",
      withFollowUp: effectiveness.withFollowUp.responseRate,
      withoutFollowUp: effectiveness.withoutFollowUp.responseRate,
    },
    {
      label: "Acceptance rate",
      withFollowUp: effectiveness.withFollowUp.acceptanceRate,
      withoutFollowUp: effectiveness.withoutFollowUp.acceptanceRate,
    },
  ];

  const series: SvgChartSeries[] = [
    {
      key: "withFollowUp",
      label: "With follow-up",
      color: "var(--chart-series-1)",
      kind: "bar",
    },
    {
      key: "withoutFollowUp",
      label: "Without follow-up",
      color: "var(--chart-series-2)",
      kind: "bar",
    },
  ];

  const tooltipSeries: AnalyticsTooltipSeries[] = series.map((entry) => ({
    key: entry.key,
    label: entry.label ?? entry.key,
    color: entry.color,
    format: (value) => formatPercent(value),
  }));

  return (
    <SvgChart
      data={data}
      series={series}
      ariaLabel={ariaLabel}
      height={ANALYTICS_PLOT_HEIGHT}
      domainMax={1}
      yTickFormat={(value) => formatPercent(value, 0)}
      tooltipSeries={tooltipSeries}
    />
  );
}
