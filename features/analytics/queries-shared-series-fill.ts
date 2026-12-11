/** Rollup gap filling from live source tables. */
/** Analytics daily-series loading: rollup dailies, live-day synthesis, and series assembly. */
import "server-only";

import { addUtcDays, toIso, todayStartUtc } from "./queries-shared";
import { loadLiveDailies, type DailyMetricRow } from "./queries-shared-series-loaders";

/**
 * Fills the days the rollup has not processed with live source-table numbers.
 *
 * The rollup stays the fast path; this only runs when the window contains
 * days the job never covered. Only those days are read — the rollup's own
 * numbers are left alone.
 */
export async function fillMissingRollupDays(
  businessId: string,
  since: Date,
  until: Date,
  dailies: Map<string, DailyMetricRow>,
): Promise<void> {
  const todayIso = toIso(todayStartUtc());
  const sinceIso = toIso(since);
  const untilIso = toIso(until);

  // Only completed days are expected to have a rollup row; today is always
  // read live.
  const lastCompleted = todayIso < untilIso ? todayIso : untilIso;

  // The rollup writes a row for every business on every day it has processed,
  // so a missing row means the job never reached that day.
  const missing: string[] = [];
  for (
    let cursor = sinceIso;
    cursor < lastCompleted;
    cursor = toIso(addUtcDays(new Date(`${cursor}T00:00:00Z`), 1))
  ) {
    if (!dailies.has(cursor)) missing.push(cursor);
  }

  if (missing.length === 0) return;

  const live = await loadLiveDailies(businessId, missing);
  for (const [date, row] of live) {
    if (!dailies.has(date)) {
      dailies.set(date, row);
    }
  }
}
