/** Admin AI requests list query: filter conditions, ordered rows, pagination. */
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
  type SQL,
} from "drizzle-orm";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import {
  adminAiRequestsFiltersSchema,
  type AdminAiRequestsListFilters,
} from "@/features/admin/schemas";
import type {
  AdminAiRequestRow,
  AdminPaginatedResult,
} from "@/features/admin/types";
import { db } from "@/lib/db/client";
import {
  aiTokenLogs,
} from "@/lib/db/schema";

import { toOffset } from "./queries-shared";
import { likePattern } from "@/lib/sql-patterns";
import { endOfDay, truncateAiErrorMessage } from "./queries-ai-shared";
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
