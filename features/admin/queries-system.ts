/**
 * Admin system queries: audit log list, health report/summary, resolved-config matrix.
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
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import {
  type AdminAction,
  type AdminTargetType,
} from "@/features/admin/constants";
import {
  adminAuditLogListFiltersSchema,
  type AdminAuditLogListFilters,
} from "@/features/admin/schemas";
import type {
  AdminAuditLogRow,
  AdminPaginatedResult,
} from "@/features/admin/types";
import {
  adminSystemTag,
} from "@/lib/cache/admin-tags";
import {
  buildAdminHealthSummary,
  getAdminConfigMatrix,
  runAdminHealthChecks,
  type AdminConfigMatrixRow,
  type AdminHealthReport,
  type AdminHealthSummary,
} from "@/lib/admin/health-checks";
import { db } from "@/lib/db/client";
import {
  adminAuditLogs,
} from "@/lib/db/schema";

import { toOffset } from "./queries-shared";

/* ── Audit logs ──────────────────────────────────────────────────────────── */

async function listAdminAuditLogsInner(
  filters: AdminAuditLogListFilters,
): Promise<AdminPaginatedResult<AdminAuditLogRow>> {
  const { page, pageSize, adminUserId, action, targetType, targetId } =
    filters;
  const offset = toOffset(page, pageSize);

  const conditions = [] as Array<ReturnType<typeof eq>>;

  if (adminUserId) {
    conditions.push(eq(adminAuditLogs.adminUserId, adminUserId));
  }

  if (action) {
    conditions.push(eq(adminAuditLogs.action, action));
  }

  if (targetType) {
    conditions.push(eq(adminAuditLogs.targetType, targetType));
  }

  if (targetId) {
    conditions.push(eq(adminAuditLogs.targetId, targetId));
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: adminAuditLogs.id,
        adminUserId: adminAuditLogs.adminUserId,
        adminEmail: adminAuditLogs.adminEmail,
        action: adminAuditLogs.action,
        targetType: adminAuditLogs.targetType,
        targetId: adminAuditLogs.targetId,
        metadata: adminAuditLogs.metadata,
        ipAddress: adminAuditLogs.ipAddress,
        userAgent: adminAuditLogs.userAgent,
        createdAt: adminAuditLogs.createdAt,
      })
      .from(adminAuditLogs)
      .where(where)
      .orderBy(desc(adminAuditLogs.createdAt), desc(adminAuditLogs.id))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ count: count() })
      .from(adminAuditLogs)
      .where(where),
  ]);

  return {
    items: rows.map(
      (row): AdminAuditLogRow => ({
        id: row.id,
        adminUserId: row.adminUserId,
        adminEmail: row.adminEmail,
        action: row.action as AdminAction,
        targetType: row.targetType as AdminTargetType,
        targetId: row.targetId,
        metadata: row.metadata,
        ipAddress: row.ipAddress,
        userAgent: row.userAgent,
        createdAt: row.createdAt,
      }),
    ),
    total: Number(totalRows[0]?.count ?? 0),
  };
}

/**
 * Paginated audit log feed for `/admin/audit-logs`.
 *
 * Every non-null filter is applied with `AND` semantics. Results are
 * ordered `createdAt` DESC per Req 10.6.
 */
export const listAdminAuditLogs = cache(
  async (
    input: AdminAuditLogListFilters,
  ): Promise<AdminPaginatedResult<AdminAuditLogRow>> => {
    await requireAdminUser();

    const filters = adminAuditLogListFiltersSchema.parse(input);
    return listAdminAuditLogsInner(filters);
  },
);

/* ── System health ───────────────────────────────────────────────────────── */

const adminSystemCacheLife = {
  stale: 60,
  revalidate: 60,
  expire: 300,
} as const;

async function getCachedAdminHealthReport(): Promise<AdminHealthReport> {
  "use cache";

  cacheLife(adminSystemCacheLife);
  cacheTag(adminSystemTag());

  return runAdminHealthChecks();
}

export const getAdminHealthReport = cache(async (): Promise<AdminHealthReport> => {
  await requireAdminUser();
  return getCachedAdminHealthReport();
});

export const getAdminHealthSummary = cache(
  async (): Promise<AdminHealthSummary> => {
    await requireAdminUser();
    const report = await getCachedAdminHealthReport();
    return buildAdminHealthSummary(report);
  },
);

export const getAdminSystemConfigMatrix = cache(
  async (): Promise<AdminConfigMatrixRow[]> => {
    await requireAdminUser();
    return getAdminConfigMatrix();
  },
);
