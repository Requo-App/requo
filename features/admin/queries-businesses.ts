/**
 * Admin business queries: business list/search, business detail core and members.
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
  isNotNull,
  isNull,
  max,
  or,
  sql,
} from "drizzle-orm";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import {
  adminBusinessesListFiltersSchema,
  type AdminBusinessesListFilters,
} from "@/features/admin/schemas";
import type {
  AdminBusinessDetail,
  AdminBusinessDetailCore,
  AdminBusinessRow,
  AdminPaginatedResult,
} from "@/features/admin/types";
import { type BusinessMemberRole } from "@/lib/business-members";
import { db } from "@/lib/db/client";
import {
  businessMembers,
  businesses,
  inquiries,
  quotes,
  user,
} from "@/lib/db/schema";
import { isBillingEnabled } from "@/lib/deployment";

import { toOffset } from "./queries-shared";
import { likePattern } from "@/lib/sql-patterns";

/* ── Businesses ──────────────────────────────────────────────────────────── */

function buildBusinessSearchCondition(search: string) {
  const pattern = likePattern(search);

  return or(ilike(businesses.name, pattern), ilike(businesses.slug, pattern));
}

async function listAdminBusinessesInner(
  filters: AdminBusinessesListFilters,
): Promise<AdminPaginatedResult<AdminBusinessRow>> {
  const { page, pageSize, search, plan } = filters;
  const offset = toOffset(page, pageSize);
  const searchCondition = search
    ? buildBusinessSearchCondition(search)
    : undefined;
  const planCondition =
    plan && isBillingEnabled()
      ? eq(businesses.plan, plan)
      : undefined;

  const baseConditions = and(
    isNull(businesses.deletedAt),
    ...(searchCondition ? [searchCondition] : []),
    ...(planCondition ? [planCondition] : []),
  );

  const memberCountSql = sql<number>`(
    select count(*)::int
    from ${businessMembers}
    where ${businessMembers.businessId} = ${businesses.id}
  )`;

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: businesses.id,
        name: businesses.name,
        slug: businesses.slug,
        ownerEmail: user.email,
        plan: businesses.plan,
        memberCount: memberCountSql,
        createdAt: businesses.createdAt,
      })
      .from(businesses)
      .innerJoin(user, eq(user.id, businesses.ownerUserId))
      .where(baseConditions)
      .orderBy(desc(businesses.createdAt), desc(businesses.id))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ count: count() })
      .from(businesses)
      .where(baseConditions),
  ]);

  return {
    items: rows.map(
      (row): AdminBusinessRow => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        ownerEmail: row.ownerEmail,
        plan: row.plan,
        memberCount: Number(row.memberCount ?? 0),
        createdAt: row.createdAt,
      }),
    ),
    total: Number(totalRows[0]?.count ?? 0),
  };
}

/**
 * Paginated list of non-deleted businesses for `/admin/businesses`.
 *
 * Search matches `name` or `slug` as a case-insensitive substring
 * (Req 5.2). Default ordering is `createdAt` DESC.
 */
export const listAdminBusinesses = cache(
  async (
    input: AdminBusinessesListFilters,
  ): Promise<AdminPaginatedResult<AdminBusinessRow>> => {
    await requireAdminUser();

    const filters = adminBusinessesListFiltersSchema.parse(input);
    return listAdminBusinessesInner(filters);
  },
);

async function getAdminBusinessDetailCoreInner(
  businessId: string,
): Promise<AdminBusinessDetailCore | null> {
  const [rows] = await db
    .select({
      id: businesses.id,
      name: businesses.name,
      slug: businesses.slug,
      plan: businesses.plan,
      ownerUserId: businesses.ownerUserId,
      ownerEmail: user.email,
      ownerName: user.name,
      archivedAt: businesses.archivedAt,
      deletedAt: businesses.deletedAt,
      createdAt: businesses.createdAt,
      updatedAt: businesses.updatedAt,
    })
    .from(businesses)
    .innerJoin(user, eq(user.id, businesses.ownerUserId))
    .where(eq(businesses.id, businessId))
    .limit(1);

  if (!rows) {
    return null;
  }

  const [
    memberCountRows,
    inquiryCountRows,
    quoteCountRows,
    lastInquiryRows,
    lastQuoteSentRows,
  ] = await Promise.all([
    // Counted with the same inner join the member roster uses, so the
    // header total always matches the section below.
    db
      .select({ count: count() })
      .from(businessMembers)
      .innerJoin(user, eq(user.id, businessMembers.userId))
      .where(eq(businessMembers.businessId, businessId)),
    db
      .select({ count: count() })
      .from(inquiries)
      .where(
        and(eq(inquiries.businessId, businessId)),
      ),
    db
      .select({ count: count() })
      .from(quotes)
      .where(and(eq(quotes.businessId, businessId), isNull(quotes.deletedAt))),
    db
      .select({ lastInquiryAt: max(inquiries.submittedAt) })
      .from(inquiries)
      .where(
        and(eq(inquiries.businessId, businessId)),
      ),
    db
      .select({ lastQuoteSentAt: max(quotes.sentAt) })
      .from(quotes)
      .where(
        and(
          eq(quotes.businessId, businessId),
          isNotNull(quotes.sentAt),
          isNull(quotes.deletedAt),
        ),
      ),
  ]);

  return {
    id: rows.id,
    name: rows.name,
    slug: rows.slug,
    plan: rows.plan,
    ownerUserId: rows.ownerUserId,
    ownerEmail: rows.ownerEmail,
    ownerName: rows.ownerName,
    memberCount: Number(memberCountRows[0]?.count ?? 0),
    inquiryCount: Number(inquiryCountRows[0]?.count ?? 0),
    quoteCount: Number(quoteCountRows[0]?.count ?? 0),
    lastInquiryAt: lastInquiryRows[0]?.lastInquiryAt ?? null,
    lastQuoteSentAt: lastQuoteSentRows[0]?.lastQuoteSentAt ?? null,
    archivedAt: rows.archivedAt,
    deletedAt: rows.deletedAt,
    createdAt: rows.createdAt,
    updatedAt: rows.updatedAt,
  };
}

async function getAdminBusinessMembersInner(
  businessId: string,
): Promise<AdminBusinessDetail["members"]> {
  const memberRows = await db
    .select({
      userId: businessMembers.userId,
      role: businessMembers.role,
      joinedAt: businessMembers.createdAt,
      email: user.email,
      name: user.name,
    })
    .from(businessMembers)
    .innerJoin(user, eq(user.id, businessMembers.userId))
    .where(eq(businessMembers.businessId, businessId))
    .orderBy(businessMembers.createdAt);

  return memberRows.map((row) => ({
    userId: row.userId,
    email: row.email,
    name: row.name,
    role: row.role as BusinessMemberRole,
    joinedAt: row.joinedAt,
  }));
}

/**
 * Staged detail payloads for `/admin/businesses/[businessId]`.
 *
 * The core row (identity, pipeline aggregates, member count) paints the
 * header, overview, and record sidebar first; the member roster streams
 * behind its own boundary. Billing already has its own query.
 */
export const getAdminBusinessDetailCore = cache(
  async (businessId: string): Promise<AdminBusinessDetailCore | null> => {
    await requireAdminUser();

    return getAdminBusinessDetailCoreInner(businessId);
  },
);

export const getAdminBusinessMembers = cache(
  async (businessId: string): Promise<AdminBusinessDetail["members"]> => {
    await requireAdminUser();

    return getAdminBusinessMembersInner(businessId);
  },
);
