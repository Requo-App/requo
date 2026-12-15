/**
 * Business quote list queries: counts and paged rows with view/status filters.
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
  sql,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { db } from "@/lib/db/client";
import {
  followUps,
  quotes,
  } from "@/lib/db/schema";
import {
  getBusinessQuoteListCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import type {
  DashboardQuoteListItem,
} from "@/features/quotes/types";
import { getQuoteReminderKinds } from "@/features/quotes/utils";
import { getQuoteReminderDays } from "@/lib/config/limits";

import { scheduleExpiredQuotesSyncForBusiness, getQuoteListConditions, getEffectiveQuoteStatus, type GetQuoteListForBusinessInput } from "./queries-shared";

export async function getQuoteListCountForBusiness({
  businessId,
  filters,
}: GetQuoteListForBusinessInput): Promise<number> {
  scheduleExpiredQuotesSyncForBusiness(businessId);

  return getCachedQuoteListCountForBusiness({
    businessId,
    filters,
  });
}

async function getCachedQuoteListCountForBusiness({
  businessId,
  filters,
}: GetQuoteListForBusinessInput): Promise<number> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessQuoteListCacheTags(businessId));

  const conditions = getQuoteListConditions({
    businessId,
    filters,
  });

  const rows = await withCircuitBreaker(
    `dashboard:quotes-count:${businessId}`,
    () =>
      db
        .select({
          count: count(),
        })
        .from(quotes)
        .where(and(...conditions)),
  );

  return Number(rows[0]?.count ?? 0);
}

type GetQuoteListPageForBusinessInput = GetQuoteListForBusinessInput & {
  page: number;
  pageSize: number;
};

export async function getQuoteListPageForBusiness({
  businessId,
  filters,
  page,
  pageSize,
}: GetQuoteListPageForBusinessInput): Promise<DashboardQuoteListItem[]> {
  scheduleExpiredQuotesSyncForBusiness(businessId);
  return getCachedQuoteListPageForBusiness({
    businessId,
    filters,
    page,
    pageSize,
  });
}

async function getCachedQuoteListPageForBusiness({
  businessId,
  filters,
  page,
  pageSize,
}: GetQuoteListPageForBusinessInput): Promise<DashboardQuoteListItem[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessQuoteListCacheTags(businessId));

  const conditions = getQuoteListConditions({
    businessId,
    filters,
  });

  const createdAtSort = filters.sort === "oldest" ? asc : desc;
  const offset = Math.max(0, (page - 1) * pageSize);

  const rows = await withCircuitBreaker(
    `dashboard:quotes:${businessId}`,
    () =>
      db
        .select({
          id: quotes.id,
          quoteNumber: quotes.quoteNumber,
          title: quotes.title,
          customerName: quotes.customerName,
          customerEmail: quotes.customerEmail,
          customerContactMethod: quotes.customerContactMethod,
          customerContactHandle: quotes.customerContactHandle,
          totalInCents: quotes.totalInCents,
          currency: quotes.currency,
          validUntil: quotes.validUntil,
          status: getEffectiveQuoteStatus,
          archivedAt: quotes.archivedAt,
          sentAt: quotes.sentAt,
          publicViewedAt: quotes.publicViewedAt,
          customerRespondedAt: quotes.customerRespondedAt,
          pendingFollowUpCount: sql<number>`(
            select count(*)::int
            from ${followUps}
            where ${followUps.businessId} = ${quotes.businessId}
              and ${followUps.quoteId} = ${quotes.id}
              and ${followUps.status} = 'pending'
              and ${followUps.deletedAt} is null
          )`,
          nextFollowUpDueAt: sql<Date | null>`(
            select min(${followUps.dueAt})
            from ${followUps}
            where ${followUps.businessId} = ${quotes.businessId}
              and ${followUps.quoteId} = ${quotes.id}
              and ${followUps.status} = 'pending'
              and ${followUps.deletedAt} is null
          )`,
        })
        .from(quotes)
        .where(and(...conditions))
        .orderBy(createdAtSort(quotes.createdAt))
        .limit(pageSize)
        .offset(offset),
  );

  return rows.map((row) => {
    return {
      currency: row.currency,
      customerEmail: row.customerEmail,
      customerContactMethod: row.customerContactMethod,
      customerContactHandle: row.customerContactHandle,
      customerName: row.customerName,
      customerRespondedAt: row.customerRespondedAt,
      id: row.id,
      nextFollowUpDueAt: row.nextFollowUpDueAt,
      pendingFollowUpCount: row.pendingFollowUpCount,
      publicViewedAt: row.publicViewedAt,
      quoteNumber: row.quoteNumber,
      reminders: getQuoteReminderKinds({
        status: row.status,
        sentAt: row.sentAt,
        customerRespondedAt: row.customerRespondedAt,
        validUntil: row.validUntil,
        followUpReminderDays: getQuoteReminderDays().followUp,
        expiringSoonReminderDays: getQuoteReminderDays().expiringSoon,
      }),
      archivedAt: row.archivedAt,
      sentAt: row.sentAt,
      status: row.status,
      title: row.title,
      totalInCents: row.totalInCents,
      validUntil: row.validUntil,
    };
  });
}
