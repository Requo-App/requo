"use client";

/** Stats summary and chart-data tool-result cards. */

import {
  BarChart3,
  TrendingUp,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type {
  BaseToolResult,
} from "@/features/assistant/types";

import { formatCurrency } from "./tool-result-shared";
interface StatEntry {
  label: string;
  value: string | number;
  delta?: number;
  format?: "number" | "currency" | "percent";
  currency?: string;
}

export interface StatsSummaryResult extends BaseToolResult {
  type: "stats_summary";
  data: {
    stats: StatEntry[];
    period?: string;
  };
}

interface StatsSummaryCardProps {
  result: StatsSummaryResult;
}

export function StatsSummaryCard({ result }: StatsSummaryCardProps) {
  const { stats, period } = result.data;

  return (
    <Card size="sm" className="tool-result-card">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="size-4 text-muted-foreground" />
            <CardTitle className="text-base">{result.summary}</CardTitle>
          </div>
          {period && <span className="meta-label shrink-0">{period}</span>}
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {stats.map((stat) => {
            const formattedValue =
              stat.format === "currency"
                ? formatCurrency(Number(stat.value), stat.currency)
                : stat.format === "percent"
                  ? `${Number(stat.value).toFixed(1)}%`
                  : stat.value;

            return (
              <div
                key={stat.label}
                className="rounded-lg bg-muted/50 px-3 py-2.5"
              >
                <dt className="meta-label">
                  {stat.label}
                </dt>
                <dd className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-lg font-semibold text-foreground tabular-nums">
                    {formattedValue}
                  </span>
                  {stat.delta !== undefined && (
                    <span
                      className={cn(
                        "text-xs font-medium",
                        stat.delta >= 0
                          ? "text-success-ink"
                          : "text-destructive-ink",
                      )}
                    >
                      {stat.delta >= 0 ? "+" : ""}
                      {stat.delta.toFixed(1)}%
                    </span>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// ChartDataCard
// ---------------------------------------------------------------------------

interface ChartSeries {
  name: string;
  data: Array<{ label: string; value: number }>;
}

export interface ChartDataResult extends BaseToolResult {
  type: "chart_data";
  data: {
    chartType: "bar" | "line" | "area";
    series: ChartSeries[];
    xAxisLabel?: string;
    yAxisLabel?: string;
    valueFormat?: "number" | "currency" | "percent";
    currency?: string;
  };
}

interface ChartDataCardProps {
  result: ChartDataResult;
}

export function ChartDataCard({ result }: ChartDataCardProps) {
  const { series, valueFormat, currency } = result.data;
  const primarySeries = series[0];

  if (!primarySeries || primarySeries.data.length === 0) {
    return (
      <Card size="sm" className="tool-result-card">
        <CardHeader>
          <div className="flex items-center gap-2">
            <TrendingUp className="size-4 text-muted-foreground" />
            <CardTitle className="text-base">{result.summary}</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No chart data available.</p>
        </CardContent>
      </Card>
    );
  }

  const max = Math.max(...primarySeries.data.map((d) => d.value));

  const formatVal = (v: number) =>
    valueFormat === "currency"
      ? formatCurrency(v, currency)
      : valueFormat === "percent"
        ? `${v.toFixed(1)}%`
        : String(v);

  return (
    <Card size="sm" className="tool-result-card">
      <CardHeader>
        <div className="flex items-center gap-2">
          <TrendingUp className="size-4 text-muted-foreground" />
          <CardTitle className="text-base">{result.summary}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {/* Minimal bar chart visualization */}
        <div
          className="flex items-end gap-1"
          role="img"
          aria-label={`Bar chart: ${result.summary}`}
        >
          {primarySeries.data.map((point) => {
            const height = max > 0 ? Math.max(4, (point.value / max) * 80) : 4;
            return (
              <div
                key={point.label}
                className="flex flex-1 flex-col items-center gap-1 group"
                title={`${point.label}: ${formatVal(point.value)}`}
              >
                <div
                  className="motion-transition w-full rounded-sm bg-primary/80 group-hover:bg-primary"
                  style={{ height: `${height}px` }}
                />
                <span className="text-xs text-muted-foreground truncate w-full text-center">
                  {point.label}
                </span>
              </div>
            );
          })}
        </div>
        {/* Series legend if multiple series */}
        {series.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-3">
            {series.map((s) => (
              <span key={s.name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="size-2 rounded-full bg-primary" />
                {s.name}
              </span>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// KnowledgeResultsCard
// ---------------------------------------------------------------------------

