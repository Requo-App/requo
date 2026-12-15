/**
 * Shared admin query primitives: time windows, cache-life constants, pagination offset.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

/* ── Helpers ─────────────────────────────────────────────────────────────── */

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const ONE_HOUR_MS = 60 * 60 * 1000;

export function sevenDaysAgo(): Date {
  return new Date(Date.now() - SEVEN_DAYS_MS);
}

export function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * ONE_HOUR_MS);
}

export function toOffset(page: number, pageSize: number): number {
  return Math.max(0, (page - 1) * pageSize);
}

/* ── AI ──────────────────────────────────────────────────────────────────── */

export const adminAiCacheLife = {
  stale: 60,
  revalidate: 60,
  expire: 300,
} as const;
