/**
 * Shared analytics query primitives: tiny numeric/date helpers, rollup daily series loading, overview period rows, benchmark/size-tier lookups.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  type AnalyticsWindow,
} from "@/features/analytics/lib/window";
import type {
  AnalyticsRankedItem,
} from "@/features/analytics/types";

export function num(value: unknown): number {
  if (value === null || value === undefined) return 0;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function numOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 10) / 10 : null;
}

export function rate(numerator: number, denominator: number): number {
  return denominator > 0 ? numerator / denominator : 0;
}

export function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function todayStartUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function addUtcDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

/**
 * Cache-key suffix for a resolved window. Presets are stable for the whole
 * UTC day; custom ranges never reach a cached function.
 */
export function windowCacheSuffix(window: AnalyticsWindow): string {
  return [
    window.preset,
    window.bucket,
    toIso(window.since),
    toIso(window.until),
    window.comparison ? "cmp" : "nocmp",
  ].join(":");
}

export function rankedItem(
  label: string,
  count: number,
  total: number,
  options: { detail?: string; href?: string | null } = {},
): AnalyticsRankedItem {
  return {
    label,
    count,
    detail: options.detail,
    share: rate(count, total),
    href: options.href ?? null,
  };
}

export { buildSeries } from "./queries-shared-series";
export { getOverviewPeriodRows } from "./queries-shared-overview";
export { getBenchmarkRows, getSizeTierForBusiness } from "./queries-shared-benchmarks";
