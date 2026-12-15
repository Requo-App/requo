/** Assistant inquiry queries: search and stats. */
/**
 * Assistant Queries
 *
 * Database query functions for assistant tools.
 * All queries are business-scoped.
 */

import { db } from "@/lib/db/client";
import { eq, and, gte, lte, desc, asc, sql } from "drizzle-orm";
import { services, inquiries } from "@/lib/db/schema";
import type {
  SearchInquiriesInput,
} from "./schemas";
import { visibleInquiryConditions } from "./queries-shared";
/**
 * Search inquiries with filters
 * Business-scoped via businessId parameter
 */
export async function searchInquiriesQuery(
  businessId: string,
  params: SearchInquiriesInput
) {
  const conditions = [
    eq(inquiries.businessId, businessId),
    ...visibleInquiryConditions(),
  ];

  if (params.status) {
    conditions.push(eq(inquiries.status, params.status));
  }

  if (params.dateRange) {
    conditions.push(gte(inquiries.createdAt, new Date(params.dateRange.start)));
    conditions.push(lte(inquiries.createdAt, new Date(params.dateRange.end)));
  }

  if (params.customerEmail) {
    conditions.push(
      sql`lower(${inquiries.customerEmail}) = lower(${params.customerEmail})`,
    );
  }

  if (params.customerName) {
    conditions.push(
      sql`lower(${inquiries.customerName}) like lower(${"%" + params.customerName + "%"})`,
    );
  }

  if (params.aiAssisted !== undefined) {
    conditions.push(eq(inquiries.aiAssisted, params.aiAssisted));
  }

  if (params.serviceSlug) {
    conditions.push(eq(services.slug, params.serviceSlug));
  }

  const orderBy =
    params.sortOrder === "asc"
      ? asc(inquiries[params.sortBy])
      : desc(inquiries[params.sortBy]);

  const results = await db
    .select({
      id: inquiries.id,
      customerName: inquiries.customerName,
      customerEmail: inquiries.customerEmail,
      status: inquiries.status,
      serviceName: services.name,
      serviceSlug: services.slug,
      source: inquiries.source,
      aiAssisted: inquiries.aiAssisted,
      createdAt: inquiries.createdAt,
      updatedAt: inquiries.updatedAt,
    })
    .from(inquiries)
    .leftJoin(
      services,
      eq(inquiries.serviceId, services.id),
    )
    .where(and(...conditions))
    .orderBy(orderBy)
    .limit(params.limit)
    .offset(params.offset);

  // Get total count for pagination.
  // The conditions may reference the joined `business_inquiry_forms` table
  // (the serviceSlug filter), so the count query needs the same join —
  // otherwise Postgres rejects the reference with 42P01.
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(inquiries)
    .leftJoin(
      services,
      eq(inquiries.serviceId, services.id),
    )
    .where(and(...conditions));

  return {
    results,
    total: count,
    hasMore: params.offset + params.limit < count,
  };
}

/**
 * Get inquiry statistics
 * Business-scoped via businessId parameter
 */
export async function getInquiryStatsQuery(
  businessId: string,
  params: { dateRange?: { start: string; end: string } }
) {
  const conditions = [
    eq(inquiries.businessId, businessId),
    ...visibleInquiryConditions(),
  ];

  if (params.dateRange) {
    conditions.push(gte(inquiries.createdAt, new Date(params.dateRange.start)));
    conditions.push(lte(inquiries.createdAt, new Date(params.dateRange.end)));
  }

  // Total count
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(inquiries)
    .where(and(...conditions));

  // By status
  const byStatusRaw = await db
    .select({
      status: inquiries.status,
      count: sql<number>`count(*)`,
    })
    .from(inquiries)
    .where(and(...conditions))
    .groupBy(inquiries.status);

  const byStatus = Object.fromEntries(
    byStatusRaw.map((row: { status: string; count: number }) => [row.status, row.count])
  );

  // By source
  const bySourceRaw = await db
    .select({
      source: inquiries.source,
      count: sql<number>`count(*)`,
    })
    .from(inquiries)
    .where(and(...conditions))
    .groupBy(inquiries.source);

  const bySource = Object.fromEntries(
    bySourceRaw.map((row: { source: string | null; count: number }) => [row.source ?? "unknown", row.count])
  );

  // AI assisted
  const [{ aiAssistedCount }] = await db
    .select({ aiAssistedCount: sql<number>`count(*)` })
    .from(inquiries)
    .where(and(...conditions, eq(inquiries.aiAssisted, true)));

  return {
    total,
    byStatus,
    bySource,
    aiAssistedCount,
    aiAssistedPercentage: total > 0 ? (aiAssistedCount / total) * 100 : 0,
  };
}

