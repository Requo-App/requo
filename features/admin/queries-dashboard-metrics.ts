/** Admin overview metrics query: status breakdowns over bounded windows. */
/**
 * Admin dashboard landing queries: counts, overview metrics, recent activity.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  gte,
  isNull,
  sql,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import type {
  AdminOverviewMetrics,
  AdminStatusBreakdown,
} from "@/features/admin/types";
import { inquiryStatuses, type InquiryStatus } from "@/features/inquiries/types";
import { quoteStatuses, type QuoteStatus } from "@/features/quotes/types";
import {
  adminDashboardTag,
} from "@/lib/cache/admin-tags";
import { db } from "@/lib/db/client";
import {
  aiTokenLogs,
  emailOutbox,
  emailOutboxStatuses,
  inquiries,
  quotes,
  type EmailOutboxStatus,
} from "@/lib/db/schema";

import { sevenDaysAgo, hoursAgo } from "./queries-shared";

/** Cache life used by the landing dashboard counts (Req 2.3: ≤ 60s). */
const adminDashboardCacheLife = {
  stale: 60,
  revalidate: 60,
  expire: 300,
} as const;

/**
 * Zero-fill a `GROUP BY status` result into a complete breakdown.
 *
 * Postgres only returns rows for statuses that actually occur, but the
 * Overview renders a full pipeline ("3 new · 0 quoted · 2 won"), so every
 * status is seeded to 0 first and then overwritten by the real counts.
 *
 * `count()` comes back from postgres-js as a string for `bigint`, so the
 * `::int` cast in each query is load-bearing — without it every count would
 * be a numeric string. `Number()` is kept as a belt-and-braces coercion for
 * drivers that still return text.
 */
function toStatusBreakdown<Status extends string>(
  statuses: readonly Status[],
  rows: Array<{ status: Status; count: number | string }>,
): AdminStatusBreakdown<Status> {
  const byStatus = Object.fromEntries(
    statuses.map((status) => [status, 0]),
  ) as Record<Status, number>;

  let total = 0;

  for (const row of rows) {
    const value = Number(row.count ?? 0);
    byStatus[row.status] = value;
    total += value;
  }

  return { total, byStatus };
}

/**
 * Overview aggregates.
 *
 * Aggregate-only by design: every statement below is a `count()` / `GROUP BY`
 * / `FILTER` aggregate, never a row load. The page must stay fast regardless
 * of how much data the platform holds.
 *
 * Index note (no migrations are permitted in this project): `ai_token_logs`
 * and `admin_audit_logs` have global time-leading indexes, so the 24-hour AI
 * window and the activity feed are indexed. `email_outbox`, `inquiries`, and
 * `quotes` only have `business_id`-leading time indexes, so the global
 * `created_at`/`submitted_at` filters here fall back to a scan. That is
 * tolerable because each window is bounded (24h/7d) and the whole payload is
 * cached for 60 seconds — but it is the reason these queries are windowed
 * rather than unbounded.
 */
async function getCachedAdminOverviewMetrics(): Promise<AdminOverviewMetrics> {
  "use cache";

  cacheLife(adminDashboardCacheLife);
  cacheTag(adminDashboardTag());

  const since24h = hoursAgo(24);
  const since7d = sevenDaysAgo();

  const [inquiryRows, quoteRows, email24hRows, email7dRows, aiRows] =
    await Promise.all([
      db
        .select({
          status: inquiries.status,
          count: sql<number>`count(*)::int`,
        })
        .from(inquiries)
        .where(isNull(inquiries.deletedAt))
        .groupBy(inquiries.status),
      db
        .select({
          status: quotes.status,
          count: sql<number>`count(*)::int`,
        })
        .from(quotes)
        .where(isNull(quotes.deletedAt))
        .groupBy(quotes.status),
      db
        .select({
          status: emailOutbox.status,
          count: sql<number>`count(*)::int`,
        })
        .from(emailOutbox)
        .where(gte(emailOutbox.createdAt, since24h))
        .groupBy(emailOutbox.status),
      db
        .select({
          status: emailOutbox.status,
          count: sql<number>`count(*)::int`,
        })
        .from(emailOutbox)
        .where(gte(emailOutbox.createdAt, since7d))
        .groupBy(emailOutbox.status),
      db
        .select({
          calls: sql<number>`count(*)::int`,
          errors: sql<number>`(count(*) filter (where ${aiTokenLogs.status} = 'error'))::int`,
          totalTokens: sql<number>`coalesce(sum(${aiTokenLogs.totalTokens}), 0)::int`,
          // `estimated_cost_cents` is nullable: unpriced models log NULL, so
          // the sum silently excludes them. `unpricedCalls` is what tells the
          // UI this total is a floor, not the real spend.
          estimatedCostCents: sql<number>`coalesce(sum(${aiTokenLogs.estimatedCostCents}), 0)::int`,
          unpricedCalls: sql<number>`(count(*) filter (where ${aiTokenLogs.unpriced}))::int`,
          cacheHits: sql<number>`(count(*) filter (where ${aiTokenLogs.cacheHit}))::int`,
          // avg() is NULL over an empty window; ::float8 keeps postgres-js
          // from handing back a numeric string.
          averageLatencyMs: sql<number | null>`avg(${aiTokenLogs.latencyMs})::float8`,
        })
        .from(aiTokenLogs)
        .where(gte(aiTokenLogs.createdAt, since24h)),
    ]);

  const ai = aiRows[0];

  return {
    inquiries: toStatusBreakdown<InquiryStatus>(inquiryStatuses, inquiryRows),
    quotes: toStatusBreakdown<QuoteStatus>(quoteStatuses, quoteRows),
    email: {
      last24h: toStatusBreakdown<EmailOutboxStatus>(
        emailOutboxStatuses,
        email24hRows,
      ),
      last7d: toStatusBreakdown<EmailOutboxStatus>(
        emailOutboxStatuses,
        email7dRows,
      ),
    },
    ai: {
      calls: Number(ai?.calls ?? 0),
      errors: Number(ai?.errors ?? 0),
      totalTokens: Number(ai?.totalTokens ?? 0),
      estimatedCostCents: Number(ai?.estimatedCostCents ?? 0),
      unpricedCalls: Number(ai?.unpricedCalls ?? 0),
      cacheHits: Number(ai?.cacheHits ?? 0),
      averageLatencyMs:
        ai?.averageLatencyMs == null ? null : Number(ai.averageLatencyMs),
    },
  };
}

/**
 * Overview aggregates for the admin landing page.
 *
 * Same two-layer cache as the dashboard counts: `"use cache"` cross-request
 * with a 60-second cap, `React.cache` for per-render dedupe.
 */
export const getAdminOverviewMetrics = cache(
  async (): Promise<AdminOverviewMetrics> => {
    await requireAdminUser();

    return getCachedAdminOverviewMetrics();
  },
);
