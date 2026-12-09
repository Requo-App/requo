/** Performance benchmarks and goals row. */

import {
  formatDuration,
  formatMoney,
  formatNumber,
  formatPercentValue,
} from "@/features/analytics/format";
import type {
  AnalyticsGoalRow,
} from "@/features/analytics/types";
import { cn } from "@/lib/utils";

import { AnalyticsCard } from "../primitives/analytics-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";
import { BarList, type BarListItem } from "../primitives/bar-list";

/**
 * Performance tab sections (Pro).
 *
 * One section per Suspense boundary: every export awaits the shared
 * `getPerformanceData` promise, so the first boundary to render starts the
 * query and the rest resolve from the same in-flight promise. Sections stay
 * resilient in isolation — each one re-checks the slice it renders. The
 * `PerformanceEmptyGuard` renders the range-empty state once instead of every
 * card repeating "no data".
 *
 * Rows are symmetric: two cards of six columns, one card of twelve, or three
 * cards of four. A row whose second card has no data gives its remaining
 * card the full width instead of leaving a hole.
 */

import type { PerformanceSectionProps } from "./performance";
// ---------------------------------------------------------------------------
// Benchmarks and goals
// ---------------------------------------------------------------------------

export async function PerformanceBenchmarksRow(props: PerformanceSectionProps) {
  const data = await props.dataPromise;
  const hasBenchmarks = data.benchmarks.length > 0;
  const hasGoals = data.goals.length > 0;
  if (!hasBenchmarks && !hasGoals) return null;

  const { currency } = data;

  const benchmarkItems: BarListItem[] = data.benchmarks.map((row) => ({
    key: row.key,
    label: row.label,
    value:
      row.format === "percent"
        ? formatPercentValue(row.yours ?? 0)
        : formatDuration(row.yours ?? null),
    share:
      row.yours !== null && row.median !== null && row.median > 0
        ? Math.min(row.yours / row.median, 1)
        : 0,
    meta: `Median ${row.format === "percent" ? formatPercentValue(row.median ?? 0) : formatDuration(row.median ?? null)} · ${row.businessCount ?? 0} businesses`,
  }));

  return (
    <AnalyticsRow>
      {hasBenchmarks ? (
        <AnalyticsCard
          className={analyticsCol(hasGoals ? 6 : 12)}
          title="How you compare"
          description="Your numbers against the median for similar businesses. Benchmarks publish once at least 10 businesses share data."
        >
          <BarList items={benchmarkItems} />
        </AnalyticsCard>
      ) : null}

      {hasGoals ? (
        <AnalyticsCard
          className={analyticsCol(hasBenchmarks ? 6 : 12)}
          title="Goals"
          description="Targets configured for this business, measured against the selected period."
        >
          <ul className="flex flex-col gap-5">
            {data.goals.map((goal) => (
              <GoalProgressRow
                key={goal.metricKey}
                goal={goal}
                currency={currency}
              />
            ))}
          </ul>
        </AnalyticsCard>
      ) : null}
    </AnalyticsRow>
  );
}

export function formatGoalValue(goal: AnalyticsGoalRow, value: number, currency: string) {
  if (goal.format === "percent") return formatPercentValue(value);
  if (goal.format === "currency") return formatMoney(Math.round(value * 100), currency);
  if (goal.metricKey === "avgResponseHours") return formatDuration(value);
  return formatNumber(value);
}

export function GoalProgressRow({
  goal,
  currency,
}: {
  goal: AnalyticsGoalRow;
  currency: string;
}) {
  const met = goal.lowerIsBetter ? goal.current <= goal.target : goal.current >= goal.target;
  const ratio =
    goal.target > 0
      ? goal.lowerIsBetter
        ? Math.min(goal.target / Math.max(goal.current, 0.0001), 1)
        : Math.min(goal.current / goal.target, 1)
      : goal.current > 0
        ? 1
        : 0;

  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-foreground">{goal.label}</span>
        <span className="text-sm font-semibold tabular-nums text-foreground">
          {formatGoalValue(goal, goal.current, currency)}
          <span className="ml-1 text-xs font-normal text-muted-foreground">
            of {formatGoalValue(goal, goal.target, currency)}
          </span>
        </span>
      </div>
      <div className="analytics-track h-1.5 w-full overflow-hidden rounded-full">
        <div
          className={cn("h-full rounded-full", met ? "bg-success" : "bg-primary")}
          style={{ width: `${Math.max(ratio * 100, 2)}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {met ? "Target met" : goal.lowerIsBetter ? "Above target" : "In progress"}
      </p>
    </li>
  );
}

