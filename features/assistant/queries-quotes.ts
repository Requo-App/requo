/** Assistant quote queries: search and stats. */
/**
 * Assistant Queries
 *
 * Database query functions for assistant tools.
 * All queries are business-scoped.
 */

import { db } from "@/lib/db/client";
import { eq, and, gte, lte, desc, asc, sql, isNotNull } from "drizzle-orm";
import { quotes } from "@/lib/db/schema";
import type {
  SearchQuotesInput,
  GetQuoteStatsInput,
} from "./schemas";
import { visibleQuoteConditions } from "./queries-shared";
/**
 * Search quotes with filters
 * Business-scoped via businessId parameter
 */
export async function searchQuotesQuery(
  businessId: string,
  params: SearchQuotesInput
) {
  const conditions = [
    eq(quotes.businessId, businessId),
    ...visibleQuoteConditions(),
  ];

  if (params.status) {
    conditions.push(eq(quotes.status, params.status));
  }

  if (params.dateRange) {
    conditions.push(gte(quotes.createdAt, new Date(params.dateRange.start)));
    conditions.push(lte(quotes.createdAt, new Date(params.dateRange.end)));
  }

  if (params.customerEmail) {
    conditions.push(
      sql`lower(${quotes.customerEmail}) = lower(${params.customerEmail})`,
    );
  }

  if (params.customerName) {
    conditions.push(
      sql`lower(${quotes.customerName}) like lower(${"%" + params.customerName + "%"})`,
    );
  }

  if (params.minValue !== undefined) {
    conditions.push(gte(quotes.totalInCents, Math.round(params.minValue * 100)));
  }

  if (params.maxValue !== undefined) {
    conditions.push(lte(quotes.totalInCents, Math.round(params.maxValue * 100)));
  }

  if (params.inquiryId) {
    conditions.push(eq(quotes.inquiryId, params.inquiryId));
  }

  const sortColumn =
    params.sortBy === "total"
      ? quotes.totalInCents
      : params.sortBy === "sentAt"
        ? quotes.sentAt
        : params.sortBy === "customerName"
          ? quotes.customerName
          : quotes.createdAt;

  const orderBy =
    params.sortOrder === "asc" ? asc(sortColumn) : desc(sortColumn);

  const results = await db
    .select({
      id: quotes.id,
      quoteNumber: quotes.quoteNumber,
      customerName: quotes.customerName,
      customerEmail: quotes.customerEmail,
      status: quotes.status,
      totalInCents: quotes.totalInCents,
      currency: quotes.currency,
      sentAt: quotes.sentAt,
      viewedAt: quotes.publicViewedAt,
      respondedAt: quotes.customerRespondedAt,
      createdAt: quotes.createdAt,
    })
    .from(quotes)
    .where(and(...conditions))
    .orderBy(orderBy)
    .limit(params.limit)
    .offset(params.offset);

  // Get total count and total value
  const [{ count, totalValue }] = await db
    .select({
      count: sql<number>`count(*)`,
      totalValue: sql<number>`sum(${quotes.totalInCents})`,
    })
    .from(quotes)
    .where(and(...conditions));

  return {
    results,
    total: count,
    totalValue: totalValue || 0,
    hasMore: params.offset + params.limit < count,
  };
}

/**
 * Get quote statistics
 * Business-scoped via businessId parameter
 */
export async function getQuoteStatsQuery(
  businessId: string,
  params: Pick<GetQuoteStatsInput, "dateRange">
) {
  const conditions = [
    eq(quotes.businessId, businessId),
    ...visibleQuoteConditions(),
  ];

  if (params.dateRange) {
    conditions.push(gte(quotes.createdAt, new Date(params.dateRange.start)));
    conditions.push(lte(quotes.createdAt, new Date(params.dateRange.end)));
  }

  // Total count
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(quotes)
    .where(and(...conditions));

  // By status
  const byStatusRaw = await db
    .select({
      status: quotes.status,
      count: sql<number>`count(*)`,
    })
    .from(quotes)
    .where(and(...conditions))
    .groupBy(quotes.status);

  const byStatus = Object.fromEntries(
    byStatusRaw.map((row: { status: string; count: number }) => [row.status, row.count])
  );

  // Pipeline value: sum of sent/viewed quotes (not yet responded)
  const [{ pipelineValue }] = await db
    .select({ pipelineValue: sql<number>`coalesce(sum(${quotes.totalInCents}), 0)` })
    .from(quotes)
    .where(
      and(
        ...conditions,
        sql`${quotes.status} = 'sent'`,
        sql`${quotes.customerRespondedAt} is null`
      )
    );

  // Accepted value
  const [{ acceptedValue }] = await db
    .select({ acceptedValue: sql<number>`coalesce(sum(${quotes.totalInCents}), 0)` })
    .from(quotes)
    .where(and(...conditions, sql`${quotes.status} = 'accepted'`));

  // Average quote value
  const [{ avgValue }] = await db
    .select({ avgValue: sql<number>`coalesce(avg(${quotes.totalInCents}), 0)` })
    .from(quotes)
    .where(and(...conditions));

  // Acceptance rate (accepted / (accepted + rejected))
  const responded = (byStatus["accepted"] ?? 0) + (byStatus["rejected"] ?? 0);
  const acceptanceRate =
    responded > 0 ? ((byStatus["accepted"] ?? 0) / responded) * 100 : 0;

  // View rate (publicViewedAt set / sent)
  const sentCount = byStatus["sent"] ?? 0;
  const [{ viewedCount }] = await db
    .select({ viewedCount: sql<number>`count(*)` })
    .from(quotes)
    .where(and(...conditions, isNotNull(quotes.publicViewedAt)));

  const viewRate = sentCount > 0 ? (viewedCount / sentCount) * 100 : 0;

  // Average time to view (hours from sentAt to publicViewedAt)
  const [{ avgTimeToViewHours }] = await db
    .select({
      avgTimeToViewHours: sql<number>`coalesce(
        avg(extract(epoch from (${quotes.publicViewedAt} - ${quotes.sentAt})) / 3600),
        0
      )`,
    })
    .from(quotes)
    .where(
      and(
        ...conditions,
        isNotNull(quotes.sentAt),
        isNotNull(quotes.publicViewedAt)
      )
    );

  // Average time to respond (hours from sentAt to customerRespondedAt)
  const [{ avgTimeToRespondHours }] = await db
    .select({
      avgTimeToRespondHours: sql<number>`coalesce(
        avg(extract(epoch from (${quotes.customerRespondedAt} - ${quotes.sentAt})) / 3600),
        0
      )`,
    })
    .from(quotes)
    .where(
      and(
        ...conditions,
        isNotNull(quotes.sentAt),
        isNotNull(quotes.customerRespondedAt)
      )
    );

  return {
    total,
    byStatus,
    pipelineValue: pipelineValue ?? 0,
    acceptedValue: acceptedValue ?? 0,
    averageQuoteValue: avgValue ?? 0,
    acceptanceRate,
    viewRate,
    averageTimeToView: avgTimeToViewHours ?? 0,
    averageTimeToRespond: avgTimeToRespondHours ?? 0,
  };
}

/**
 * The most customer rows a single search scans. The search is a lookup, not
 * an export: the tool returns a page, so scanning the whole customer base on
 * every call only cost memory and latency.
 */
