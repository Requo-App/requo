/** Team analytics shared constants, month bucket type, and recent-month bucket builder. */
/**
 * Team tab: member rows, inquiry views, quote activity, workload, SLA, cohorts, benchmarks, activity series.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { formatMonthLabel } from "@/features/analytics/format";

import { toIso } from "./queries-shared";

export const RESPONSE_SLA_HOURS = 24;

export const TEAM_MONTH_COUNT = 6;

export type MonthBucket = { key: string; label: string; start: Date };

export function recentMonthBuckets(count: number, now = new Date()): MonthBucket[] {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const buckets: MonthBucket[] = [];

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const monthStart = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - offset, 1),
    );
    buckets.push({
      key: toIso(monthStart).slice(0, 7),
      label: formatMonthLabel(monthStart),
      start: monthStart,
    });
  }

  return buckets;
}
