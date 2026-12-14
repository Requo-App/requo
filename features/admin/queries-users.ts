/**
 * Admin user queries: user list/search, user detail core, owned businesses, audit logs, accounts.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  ilike,
  isNull,
  max,
  or,
  sql,
} from "drizzle-orm";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import {
  type AdminAction,
  type AdminTargetType,
} from "@/features/admin/constants";
import {
  adminUsersListFiltersSchema,
  type AdminUsersListFilters,
} from "@/features/admin/schemas";
import type {
  AdminAuditLogRow,
  AdminPaginatedResult,
  AdminUserDetailBusiness,
  AdminUserDetailCore,
  AdminUserDetailSubscription,
  AdminUserRow,
} from "@/features/admin/types";
import { db } from "@/lib/db/client";
import {
  adminAuditLogs,
  businesses,
  businessSubscriptions,
  session,
  user,
} from "@/lib/db/schema";
import type {
  SubscriptionStatus,
} from "@/lib/billing/types";
import type { PlanTier } from "@/lib/plans/plans";

import { toOffset } from "./queries-shared";
import { likePattern } from "@/lib/sql-patterns";

/* ── Users ───────────────────────────────────────────────────────────────── */

function buildUserSearchCondition(search: string) {
  const pattern = likePattern(search);

  return or(ilike(user.email, pattern), ilike(user.name, pattern));
}

function buildUserStatusCondition(
  status: AdminUsersListFilters["status"],
) {
  if (!status || status === "all") {
    return undefined;
  }

  if (status === "verified") {
    return eq(user.emailVerified, true);
  }

  if (status === "unverified") {
    return eq(user.emailVerified, false);
  }

  return eq(user.banned, true);
}

async function listAdminUsersInner(
  filters: AdminUsersListFilters,
): Promise<AdminPaginatedResult<AdminUserRow>> {
  const { page, pageSize, search, status } = filters;
  const offset = toOffset(page, pageSize);
  const searchCondition = search ? buildUserSearchCondition(search) : undefined;
  const statusCondition = buildUserStatusCondition(status);
  const whereClause =
    searchCondition && statusCondition
      ? and(searchCondition, statusCondition)
      : searchCondition ?? statusCondition;

  const lastSessionSql = sql<
    Date | null
  >`(select max(${session.createdAt}) from ${session} where ${session.userId} = ${user.id})`;

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: user.id,
        email: user.email,
        name: user.name,
        emailVerified: user.emailVerified,
        banned: user.banned,
        banReason: user.banReason,
        role: user.role,
        createdAt: user.createdAt,
        lastSessionAt: lastSessionSql,
      })
      .from(user)
      .where(whereClause)
      .orderBy(desc(user.createdAt), desc(user.id))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ count: count() })
      .from(user)
      .where(whereClause),
  ]);

  return {
    items: rows.map(
      (row): AdminUserRow => ({
        id: row.id,
        email: row.email,
        name: row.name,
        emailVerified: row.emailVerified,
        banned: row.banned,
        banReason: row.banReason,
        role: row.role ?? null,
        createdAt: row.createdAt,
        lastSessionAt: row.lastSessionAt ?? null,
      }),
    ),
    total: Number(totalRows[0]?.count ?? 0),
  };
}

/**
 * Paginated list of users for `/admin/users`.
 *
 * Search matches `email` or `name` as a case-insensitive substring
 * (Req 3.2). Default ordering is `createdAt` DESC (Req 3.4).
 */
export const listAdminUsers = cache(
  async (
    input: AdminUsersListFilters,
  ): Promise<AdminPaginatedResult<AdminUserRow>> => {
    await requireAdminUser();

    const filters = adminUsersListFiltersSchema.parse(input);
    return listAdminUsersInner(filters);
  },
);

async function getAdminUserDetailCoreInner(
  userId: string,
): Promise<AdminUserDetailCore | null> {
  const userRows = await db
    .select({
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.emailVerified,
      banned: user.banned,
      banReason: user.banReason,
      role: user.role,
      createdAt: user.createdAt,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  const userRow = userRows[0];

  if (!userRow) {
    return null;
  }

  const now = new Date();

  const [subscriptionRows, activeSessionRows, lastSessionRows, adminCountRows] =
    await Promise.all([
    db
      .select({
        plan: businessSubscriptions.plan,
        status: businessSubscriptions.status,
        currentPeriodEnd: businessSubscriptions.currentPeriodEnd,
        id: businessSubscriptions.id,
      })
      .from(businessSubscriptions)
      .innerJoin(
        businesses,
        eq(businesses.id, businessSubscriptions.businessId),
      )
      .where(
        and(eq(businesses.ownerUserId, userId), isNull(businesses.deletedAt)),
      )
      .orderBy(desc(businessSubscriptions.createdAt), desc(businessSubscriptions.id))
      .limit(1),
    db
      .select({ count: count() })
      .from(session)
      .where(and(eq(session.userId, userId), gt(session.expiresAt, now))),
    db
      .select({ lastSessionAt: max(session.createdAt) })
      .from(session)
      .where(eq(session.userId, userId)),
    db
      .select({ count: count() })
      .from(user)
      .where(and(eq(user.role, "admin"), eq(user.banned, false))),
  ]);

  const subscriptionRow = subscriptionRows[0] ?? null;
  const subscription: AdminUserDetailSubscription | null = subscriptionRow
    ? {
        id: subscriptionRow.id,
        plan: subscriptionRow.plan as PlanTier,
        status: subscriptionRow.status as SubscriptionStatus,
        currentPeriodEnd: subscriptionRow.currentPeriodEnd,
      }
    : null;

  const adminCount = Number(adminCountRows[0]?.count ?? 0);

  return {
    id: userRow.id,
    email: userRow.email,
    name: userRow.name,
    emailVerified: userRow.emailVerified,
    banned: userRow.banned,
    banReason: userRow.banReason,
    role: userRow.role ?? null,
    createdAt: userRow.createdAt,
    lastSessionAt: lastSessionRows[0]?.lastSessionAt ?? null,
    subscription,
    activeSessionCount: Number(activeSessionRows[0]?.count ?? 0),
    canDemoteTarget: userRow.role === "admin" && adminCount > 1,
  };
}

async function getAdminUserOwnedBusinessesInner(
  userId: string,
): Promise<AdminUserDetailBusiness[]> {
  const ownedBusinessRows = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      slug: businesses.slug,
      plan: businesses.plan,
    })
    .from(businesses)
    .where(
      and(
        eq(businesses.ownerUserId, userId),
        isNull(businesses.deletedAt),
      ),
    )
    .orderBy(desc(businesses.createdAt));

  return ownedBusinessRows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    plan: row.plan,
  }));
}

async function getAdminUserRecentAuditLogsInner(
  userId: string,
): Promise<AdminAuditLogRow[]> {
  const recentAuditRows = await db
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
    .where(
      and(
        eq(adminAuditLogs.targetType, "user"),
        eq(adminAuditLogs.targetId, userId),
      ),
    )
    .orderBy(desc(adminAuditLogs.createdAt), desc(adminAuditLogs.id))
    .limit(10);

  return recentAuditRows.map((row) => ({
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
  }));
}

/**
 * Staged detail payloads for `/admin/users/[userId]`.
 *
 * The core row (identity, subscription, session aggregates) paints the
 * header, overview stats, and record sidebar first; the owned-business
 * roster and the recent-audit feed each stream behind their own
 * boundary.
 */
export const getAdminUserDetailCore = cache(
  async (userId: string): Promise<AdminUserDetailCore | null> => {
    await requireAdminUser();

    return getAdminUserDetailCoreInner(userId);
  },
);

export const getAdminUserOwnedBusinesses = cache(
  async (userId: string): Promise<AdminUserDetailBusiness[]> => {
    await requireAdminUser();

    return getAdminUserOwnedBusinessesInner(userId);
  },
);

export const getAdminUserRecentAuditLogs = cache(
  async (userId: string): Promise<AdminAuditLogRow[]> => {
    await requireAdminUser();

    return getAdminUserRecentAuditLogsInner(userId);
  },
);

/**
 * Every admin account for the settings roster.
 *
 * Same row shape as `listAdminUsers` (including the last-session
 * subquery), oldest first for a stable roster. No pagination — the admin
 * count is operationally tiny.
 */
export const listAdminAccounts = cache(async (): Promise<AdminUserRow[]> => {
  await requireAdminUser();

  const lastSessionSql = sql<
    Date | null
  >`(select max(${session.createdAt}) from ${session} where ${session.userId} = ${user.id})`;

  const rows = await db
    .select({
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.emailVerified,
      banned: user.banned,
      banReason: user.banReason,
      role: user.role,
      createdAt: user.createdAt,
      lastSessionAt: lastSessionSql,
    })
    .from(user)
    .where(eq(user.role, "admin"))
    .orderBy(asc(user.createdAt), asc(user.id));

  return rows.map(
    (row): AdminUserRow => ({
      id: row.id,
      email: row.email,
      name: row.name,
      emailVerified: row.emailVerified,
      banned: row.banned,
      banReason: row.banReason,
      role: row.role ?? null,
      createdAt: row.createdAt,
      lastSessionAt: row.lastSessionAt ?? null,
    }),
  );
});
