/**
 * Admin AI queries: AI overview, requests, errors, security/routing events, providers, capacity.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  and,
  count,
  desc,
  eq,
  gte,
  ilike,
  lte,
  sql,
  type SQL,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import {
  ADMIN_AI_PROVIDERS,
  ADMIN_AI_PROVIDER_LABELS,
  ADMIN_AI_SECURITY_EVENTS_LIMIT,
  ADMIN_AI_ROUTING_EVENTS_LIMIT,
  type AdminAiProviderId,
} from "@/features/admin/constants";
import {
  adminAiErrorsFiltersSchema,
  adminAiRequestsFiltersSchema,
  type AdminAiErrorsListFilters,
  type AdminAiRequestsListFilters,
} from "@/features/admin/schemas";
import type {
  AdminAiCapacityEntry,
  AdminAiErrorRow,
  AdminAiErrorsResult,
  AdminAiOverview,
  AdminAiProvider,
  AdminAiProviders,
  AdminAiProviderBreakdown,
  AdminAiRequestRow,
  AdminAiRoutingProfile,
  AdminAiSecurityEvent,
  AdminAiRoutingEvent,
  AdminAiSessionBreakdown,
  AdminAiTaskBreakdown,
  AdminAiWindowStats,
  AdminPaginatedResult,
} from "@/features/admin/types";
import {
  adminAiTag,
} from "@/lib/cache/admin-tags";
import { db } from "@/lib/db/client";
import {
  agentSessions,
  aiRoutingEvents,
  aiSecurityEvents,
  aiTokenLogs,
} from "@/lib/db/schema";

import { sevenDaysAgo, hoursAgo, adminAiCacheLife, toOffset } from "./queries-shared";
import { likePattern } from "@/lib/sql-patterns";

/** Provider error strings are capped at this length in admin payloads. */
const AI_ERROR_MESSAGE_MAX_LENGTH = 1024;

function truncateAiErrorMessage(value: string | null): string | null {
  if (!value || value.length <= AI_ERROR_MESSAGE_MAX_LENGTH) {
    return value;
  }

  return value.slice(0, AI_ERROR_MESSAGE_MAX_LENGTH);
}

/** Inclusive upper bound for a `to` date filter (end of that UTC day). */
function endOfDay(date: Date): Date {
  const end = new Date(date.getTime());
  end.setUTCHours(23, 59, 59, 999);
  return end;
}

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

function buildAiRequestConditions(filters: AdminAiRequestsListFilters) {
  const conditions: SQL[] = [];

  if (filters.provider) {
    conditions.push(eq(aiTokenLogs.provider, filters.provider));
  }

  if (filters.status) {
    conditions.push(eq(aiTokenLogs.status, filters.status));
  }

  if (filters.businessId) {
    conditions.push(eq(aiTokenLogs.businessId, filters.businessId));
  }

  if (filters.model) {
    conditions.push(ilike(aiTokenLogs.model, likePattern(filters.model)));
  }

  if (filters.taskType) {
    conditions.push(ilike(aiTokenLogs.taskType, likePattern(filters.taskType)));
  }

  // `search` is an exact request-id lookup for support flows.
  if (filters.search) {
    conditions.push(eq(aiTokenLogs.id, filters.search));
  }

  if (filters.from) {
    conditions.push(gte(aiTokenLogs.createdAt, filters.from));
  }

  if (filters.to) {
    conditions.push(lte(aiTokenLogs.createdAt, endOfDay(filters.to)));
  }

  return conditions.length > 0 ? and(...conditions) : undefined;
}

async function listAdminAiRequestsInner(
  filters: AdminAiRequestsListFilters,
): Promise<AdminPaginatedResult<AdminAiRequestRow>> {
  const { page, pageSize } = filters;
  const offset = toOffset(page, pageSize);
  const where = buildAiRequestConditions(filters);

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: aiTokenLogs.id,
        provider: aiTokenLogs.provider,
        model: aiTokenLogs.model,
        taskType: aiTokenLogs.taskType,
        status: aiTokenLogs.status,
        totalTokens: aiTokenLogs.totalTokens,
        estimatedCostCents: aiTokenLogs.estimatedCostCents,
        cacheHit: aiTokenLogs.cacheHit,
        latencyMs: aiTokenLogs.latencyMs,
        errorMessage: aiTokenLogs.errorMessage,
        businessId: aiTokenLogs.businessId,
        createdAt: aiTokenLogs.createdAt,
      })
      .from(aiTokenLogs)
      .where(where)
      .orderBy(desc(aiTokenLogs.createdAt), desc(aiTokenLogs.id))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(aiTokenLogs).where(where),
  ]);

  return {
    items: rows.map(
      (row): AdminAiRequestRow => ({
        id: row.id,
        provider: row.provider,
        model: row.model,
        taskType: row.taskType,
        status: row.status,
        totalTokens: row.totalTokens,
        estimatedCostCents: row.estimatedCostCents,
        cacheHit: row.cacheHit,
        latencyMs: row.latencyMs,
        errorMessage: truncateAiErrorMessage(row.errorMessage),
        businessId: row.businessId,
        createdAt: row.createdAt,
      }),
    ),
    total: Number(totalRows[0]?.count ?? 0),
  };
}

/**
 * Paginated per-call AI request log for `/admin/ai/requests`.
 *
 * `ai_token_logs` has 90-day retention, so history is bounded by design —
 * the page says so. Default ordering is `createdAt` DESC.
 */
export const listAdminAiRequests = cache(
  async (
    input: AdminAiRequestsListFilters,
  ): Promise<AdminPaginatedResult<AdminAiRequestRow>> => {
    await requireAdminUser();

    const filters = adminAiRequestsFiltersSchema.parse(input);
    return listAdminAiRequestsInner(filters);
  },
);

function buildAdminAiErrorsWhere(filters: AdminAiErrorsListFilters) {
  const { provider, model, taskType } = filters;
  const conditions: SQL[] = [eq(aiTokenLogs.status, "error")];

  if (provider) {
    conditions.push(eq(aiTokenLogs.provider, provider));
  }

  if (model) {
    conditions.push(ilike(aiTokenLogs.model, likePattern(model)));
  }

  if (taskType) {
    conditions.push(ilike(aiTokenLogs.taskType, likePattern(taskType)));
  }

  return and(...conditions);
}

async function listAdminAiErrorRowsInner(
  filters: AdminAiErrorsListFilters,
): Promise<AdminAiErrorsResult> {
  const { page, pageSize } = filters;
  const offset = toOffset(page, pageSize);
  const where = buildAdminAiErrorsWhere(filters);

  const [errorRows, errorTotalRows] = await Promise.all([
    db
      .select({
        id: aiTokenLogs.id,
        provider: aiTokenLogs.provider,
        model: aiTokenLogs.model,
        taskType: aiTokenLogs.taskType,
        errorMessage: aiTokenLogs.errorMessage,
        createdAt: aiTokenLogs.createdAt,
      })
      .from(aiTokenLogs)
      .where(where)
      .orderBy(desc(aiTokenLogs.createdAt), desc(aiTokenLogs.id))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(aiTokenLogs).where(where),
  ]);

  const items: AdminAiErrorRow[] = errorRows.map((row) => ({
    id: row.id,
    provider: row.provider,
    model: row.model,
    taskType: row.taskType,
    errorMessage: truncateAiErrorMessage(row.errorMessage),
    createdAt: row.createdAt,
  }));

  return {
    items,
    total: Number(errorTotalRows[0]?.count ?? 0),
  };
}

async function countAdminAiErrorsInner(
  filters: AdminAiErrorsListFilters,
): Promise<number> {
  const [row] = await db
    .select({ count: count() })
    .from(aiTokenLogs)
    .where(buildAdminAiErrorsWhere(filters));

  return Number(row?.count ?? 0);
}

async function listAdminAiSecurityEventsInner(): Promise<
  AdminAiSecurityEvent[]
> {
  const securityRows = await db
    .select({
      id: aiSecurityEvents.id,
      eventType: aiSecurityEvents.eventType,
      patternMatched: aiSecurityEvents.patternMatched,
      businessId: aiSecurityEvents.businessId,
      createdAt: aiSecurityEvents.createdAt,
    })
    .from(aiSecurityEvents)
    .orderBy(desc(aiSecurityEvents.createdAt), desc(aiSecurityEvents.id))
    .limit(ADMIN_AI_SECURITY_EVENTS_LIMIT);

  return securityRows.map((row) => ({
    id: row.id,
    eventType: row.eventType,
    patternMatched: row.patternMatched,
    businessId: row.businessId,
    createdAt: row.createdAt,
  }));
}

async function listAdminAiRoutingEventsInner(): Promise<
  AdminAiRoutingEvent[]
> {
  const routingRows = await db
    .select({
      id: aiRoutingEvents.id,
      correlationId: aiRoutingEvents.correlationId,
      eventType: aiRoutingEvents.eventType,
      taskType: aiRoutingEvents.taskType,
      userId: aiRoutingEvents.userId,
      businessId: aiRoutingEvents.businessId,
      provider: aiRoutingEvents.provider,
      model: aiRoutingEvents.model,
      reason: aiRoutingEvents.reason,
      statusCode: aiRoutingEvents.statusCode,
      latencyMs: aiRoutingEvents.latencyMs,
      attempt: aiRoutingEvents.attempt,
      createdAt: aiRoutingEvents.createdAt,
    })
    .from(aiRoutingEvents)
    .orderBy(desc(aiRoutingEvents.createdAt), desc(aiRoutingEvents.id))
    .limit(ADMIN_AI_ROUTING_EVENTS_LIMIT);

  return routingRows.map((row) => ({
    id: row.id,
    correlationId: row.correlationId,
    eventType: row.eventType,
    taskType: row.taskType,
    userId: row.userId,
    businessId: row.businessId,
    provider: row.provider,
    model: row.model,
    reason: row.reason,
    statusCode: row.statusCode,
    latencyMs: row.latencyMs,
    attempt: row.attempt,
    createdAt: row.createdAt,
  }));
}

/**
 * Failed AI calls for `/admin/ai/errors`, plus the page total.
 *
 * Only persisted telemetry is shown: `ai_token_logs.status = 'error'`.
 * Security events and fallback routing events have their own queries so each
 * streamed section fetches exactly what it renders — four separate call sites
 * must not each run the same four-query bundle.
 */
export const listAdminAiErrors = cache(
  async (input: AdminAiErrorsListFilters): Promise<AdminAiErrorsResult> => {
    await requireAdminUser();

    return listAdminAiErrorRowsInner(adminAiErrorsFiltersSchema.parse(input));
  },
);

/** Total failed AI calls for the list toolbar's result count. */
export const countAdminAiErrors = cache(
  async (input: AdminAiErrorsListFilters): Promise<number> => {
    await requireAdminUser();

    return countAdminAiErrorsInner(adminAiErrorsFiltersSchema.parse(input));
  },
);

/** Newest input-safety and output-filtering events (`/admin/ai/errors`). */
export const listAdminAiSecurityEvents = cache(
  async (): Promise<AdminAiSecurityEvent[]> => {
    await requireAdminUser();

    return listAdminAiSecurityEventsInner();
  },
);

/**
 * Newest fallback attempts and post-fallback serving models
 * (`/admin/ai/errors`). Routing rows carry a correlation ID and stable
 * failure kind — never prompts, responses, or raw provider error bodies.
 */
export const listAdminAiRoutingEvents = cache(
  async (): Promise<AdminAiRoutingEvent[]> => {
    await requireAdminUser();

    return listAdminAiRoutingEventsInner();
  },
);

/**
 * Configured providers and routing profiles for `/admin/ai/providers`.
 *
 * No database table backs this — it composes env-driven provider flags
 * with the static routing profiles. Deliberately *not* `"use cache"`d:
 * it is cheap, and a redeploy with new credentials should reflect
 * immediately. Live Redis capacity is separate (`getAdminAiCapacity`).
 */
export const getAdminAiProviders = cache(
  async (): Promise<AdminAiProviders> => {
    await requireAdminUser();

    const { ROUTING_PROFILES } = await import("@/lib/ai/routing-profiles");
    const {
      isGroqConfigured,
      isGeminiConfigured,
      isOpenRouterConfigured,
      isCloudflareAiConfigured,
      isNvidiaNimConfigured,
    } = await import("@/lib/env");
    const { isCustomAiConfigured } = await import("@/lib/ai/custom-provider");

    const configuredById: Record<AdminAiProviderId, boolean> = {
      groq: isGroqConfigured,
      google: isGeminiConfigured,
      openrouter: isOpenRouterConfigured,
      cloudflare: isCloudflareAiConfigured,
      nvidia: isNvidiaNimConfigured,
      custom: isCustomAiConfigured(),
    };

    const providers: AdminAiProvider[] = ADMIN_AI_PROVIDERS.map((id) => ({
      id,
      label: ADMIN_AI_PROVIDER_LABELS[id],
      configured: configuredById[id] ?? false,
    }));

    const profiles: AdminAiRoutingProfile[] = Object.entries(
      ROUTING_PROFILES,
    ).map(([name, profile]) => ({
      name,
      needsTools: profile.needsTools,
      minQuality: profile.minQuality,
      order: [...profile.order],
      excludedProviders: [...profile.excludedProviders],
      reasoning: profile.reasoning,
    }));

    return { providers, profiles };
  },
);

/**
 * Live per-model capacity for `/admin/ai/providers`.
 *
 * Fans out many Redis GETs, so it sits behind its own Suspense boundary
 * plus an explicit opt-in (`?capacity=1`) — never cached, never part of
 * the initial page payload. Dynamic import keeps the capacity selector's
 * module graph out of every other admin query.
 */
export async function getAdminAiCapacity(): Promise<AdminAiCapacityEntry[]> {
  await requireAdminUser();

  const { getCapacitySnapshot } = await import("@/lib/ai/capacity-selector");
  const snapshot = await getCapacitySnapshot();

  return snapshot
    .map((entry) => ({
      modelId: entry.modelId,
      loadRatio: entry.loadRatio,
      minuteUsage: entry.minuteUsage,
      dayUsage: entry.dayUsage,
      available: entry.available,
      quotaExhausted: entry.quotaExhausted,
      rpm: entry.rpm,
      rpd: entry.rpd,
      tpm: entry.tpm,
      tpd: entry.tpd,
      tokenUsage: entry.tokenUsage,
      dailyTokenUsage: entry.dailyTokenUsage,
      neuronUsageMilli: entry.neuronUsageMilli,
      neuronPool: entry.neuronPool,
    }))
    .sort((a, b) => b.loadRatio - a.loadRatio);
}
