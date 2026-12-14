"use client";

import { formatAdminCount } from "@/features/admin/components/overview/admin-overview-stats";
import type { AdminUsageDay } from "@/features/admin/types";
import {
  SvgChart,
  type SvgChartDatum,
  type SvgChartSeries,
} from "@/features/analytics/components/charts/svg-chart";

export type UsageChartPoint = AdminUsageDay & { label: string };

const usageSeries = [
  { key: "signups", label: "Sign-ups", color: "var(--chart-1)" },
  { key: "businesses", label: "Businesses", color: "var(--chart-2)" },
  { key: "inquiries", label: "Inquiries", color: "var(--chart-3)" },
  { key: "quotesSent", label: "Quotes sent", color: "var(--chart-4)" },
  { key: "emailsSent", label: "Emails sent", color: "var(--chart-5)" },
  { key: "aiCalls", label: "AI calls", color: "var(--primary)" },
] as const satisfies ReadonlyArray<{
  key: keyof AdminUsageDay;
  label: string;
  color: string;
}>;

/**
 * Platform activity chart for `/admin/usage`.
 *
 * The SVG plot is server-renderable, so the page ships the chart geometry
 * with the HTML instead of downloading a charting library after hydration.
 */
export function AdminUsageChart({
  points,
  ariaLabel = "Platform activity over time",
}: {
  points: UsageChartPoint[];
  ariaLabel?: string;
}) {
  const hasActivity = points.some((point) =>
    usageSeries.some((entry) => point[entry.key] > 0),
  );

  if (!hasActivity) {
    return (
      <div className="flex min-h-[280px] w-full flex-col items-center justify-center gap-2 text-center">
        <p className="text-sm font-medium text-foreground">No activity yet</p>
        <p className="text-sm text-muted-foreground">
          Platform activity will appear here as accounts, businesses, and
          product events accumulate.
        </p>
      </div>
    );
  }

  const data: SvgChartDatum[] = points.map((point) => {
    const datum: SvgChartDatum = { label: point.label };
    for (const entry of usageSeries) {
      datum[entry.key] = point[entry.key];
    }
    return datum;
  });

  const series: SvgChartSeries[] = usageSeries.map((entry) => ({
    key: entry.key,
    label: entry.label,
    color: entry.color,
    kind: "area",
  }));

  return (
    <div className="flex w-full flex-col gap-2">
      <SvgChart
        data={data}
        series={series}
        ariaLabel={ariaLabel}
        height={280}
        integerTicks
        yTickFormat={(value) => formatAdminCount(value)}
        tooltipSeries={usageSeries.map((entry) => ({
          key: entry.key,
          label: entry.label,
          color: entry.color,
          format: (value) => formatAdminCount(value),
        }))}
      />

      <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
        {usageSeries.map((entry) => (
          <li key={entry.key} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            {entry.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
