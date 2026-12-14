/** Admin AI overview query: 30-day window stats rolled into the cached overview payload. */
/**
 * Admin AI queries: AI overview, requests, errors, security/routing events, providers, capacity.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  count,
  gte,
  sql,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import type {
  AdminAiOverview,
  AdminAiProviderBreakdown,
  AdminAiSessionBreakdown,
  AdminAiTaskBreakdown,
  AdminAiWindowStats,
} from "@/features/admin/types";
import {
  adminAiTag,
} from "@/lib/cache/admin-tags";
import { db } from "@/lib/db/client";
import {
  agentSessions,
  aiSecurityEvents,
  aiTokenLogs,
} from "@/lib/db/schema";

import { sevenDaysAgo, hoursAgo, adminAiCacheLife } from "./queries-shared";

async function selectAiWindowStats(since: Date): Promise<AdminAiWindowStats> {
  const [row] = await db
    .select({
      requests: sql<number>`count(*)::int`,
      tokens: sql<number>`coalesce(sum(${aiTokenLogs.totalTokens}), 0)::int`,
      // Nullable for unpriced models — the sum silently excludes them, so
      // `unpricedCalls` tells the UI this total is a floor.
      estimatedCostCents: sql<number>`coalesce(sum(${aiTokenLogs.estimatedCostCents}), 0)::int`,
      unpricedCalls: sql<number>`(count(*) filter (where ${aiTokenLogs.unpriced}))::int`,
      errors: sql<number>`(count(*) filter (where ${aiTokenLogs.status} = 'error'))::int`,
      cacheHits: sql<number>`(count(*) filter (where ${aiTokenLogs.cacheHit}))::int`,
      averageLatencyMs: sql<number | null>`avg(${aiTokenLogs.latencyMs})::float8`,
    })
    .from(aiTokenLogs)
    .where(gte(aiTokenLogs.createdAt, since));

  return {
    requests: Number(row?.requests ?? 0),
    tokens: Number(row?.tokens ?? 0),
    estimatedCostCents: Number(row?.estimatedCostCents ?? 0),
    unpricedCalls: Number(row?.unpricedCalls ?? 0),
    errors: Number(row?.errors ?? 0),
    cacheHits: Number(row?.cacheHits ?? 0),
    averageLatencyMs:
      row?.averageLatencyMs == null ? null : Number(row.averageLatencyMs),
  };
}

/**
 * AI overview aggregates.
 *
 * Aggregate-only: counts / sums / GROUP BYs over bounded trailing windows,
 * never row loads. `ai_security_events` has no usable index, so its 7-day
 * count is a bounded scan by design — no migrations are permitted to fix
 * that. The whole payload caches for 60 seconds.
 */
async function getCachedAdminAiOverview(): Promise<AdminAiOverview> {
  "use cache";

  cacheLife(adminAiCacheLife);
  cacheTag(adminAiTag());

  const since24h = hoursAgo(24);
  const since7d = sevenDaysAgo();

  const [
    stats24h,
    stats7d,
    providerRows,
    taskRows,
    securityRows,
    sessionRows,
  ] = await Promise.all([
    selectAiWindowStats(since24h),
    selectAiWindowStats(since7d),
    db
      .select({
        provider: aiTokenLogs.provider,
        requests: sql<number>`count(*)::int`,
        tokens: sql<number>`coalesce(sum(${aiTokenLogs.totalTokens}), 0)::int`,
        errors: sql<number>`(count(*) filter (where ${aiTokenLogs.status} = 'error'))::int`,
      })
      .from(aiTokenLogs)
      .where(gte(aiTokenLogs.createdAt, since7d))
      .groupBy(aiTokenLogs.provider),
    db
      .select({
        taskType: aiTokenLogs.taskType,
        requests: sql<number>`count(*)::int`,
        tokens: sql<number>`coalesce(sum(${aiTokenLogs.totalTokens}), 0)::int`,
        errors: sql<number>`(count(*) filter (where ${aiTokenLogs.status} = 'error'))::int`,
      })
      .from(aiTokenLogs)
      .where(gte(aiTokenLogs.createdAt, since7d))
      .groupBy(aiTokenLogs.taskType),
    db
      .select({ count: count() })
      .from(aiSecurityEvents)
      .where(gte(aiSecurityEvents.createdAt, since7d)),
    db
      .select({
        status: agentSessions.status,
        count: sql<number>`count(*)::int`,
      })
      .from(agentSessions)
      .groupBy(agentSessions.status),
  ]);

  const byProvider: AdminAiProviderBreakdown[] = providerRows
    .map((row) => ({
      provider: row.provider,
      requests: Number(row.requests ?? 0),
      tokens: Number(row.tokens ?? 0),
      errors: Number(row.errors ?? 0),
    }))
    .sort((a, b) => b.requests - a.requests);

  const byTaskType: AdminAiTaskBreakdown[] = taskRows
    .map((row) => ({
      taskType: row.taskType,
      requests: Number(row.requests ?? 0),
      tokens: Number(row.tokens ?? 0),
      errors: Number(row.errors ?? 0),
    }))
    .sort((a, b) => b.requests - a.requests);

  const agentSessionsByStatus: AdminAiSessionBreakdown[] = sessionRows
    .map((row) => ({ status: row.status, count: Number(row.count ?? 0) }))
    .sort((a, b) => b.count - a.count);

  return {
    last24h: stats24h,
    last7d: stats7d,
    byProvider,
    byTaskType,
    securityEventsLast7d: Number(securityRows[0]?.count ?? 0),
    agentSessionsByStatus,
  };
}

/**
 * AI overview for `/admin/ai`.
 *
 * Same two-layer cache as the other overview payloads: `"use cache"`
 * cross-request with a 60-second cap, `React.cache` for per-render dedupe.
 */
export const getAdminAiOverview = cache(
  async (): Promise<AdminAiOverview> => {
    await requireAdminUser();

    return getCachedAdminAiOverview();
  },
);
