/** Admin AI errors queries: failed-call rows, total count, cached exports. */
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
  ilike,
  type SQL,
} from "drizzle-orm";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import {
  adminAiErrorsFiltersSchema,
  type AdminAiErrorsListFilters,
} from "@/features/admin/schemas";
import type {
  AdminAiErrorRow,
  AdminAiErrorsResult,
} from "@/features/admin/types";
import { db } from "@/lib/db/client";
import {
  aiTokenLogs,
} from "@/lib/db/schema";

import { toOffset } from "./queries-shared";
import { likePattern } from "@/lib/sql-patterns";
import { truncateAiErrorMessage } from "./queries-ai-shared";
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
