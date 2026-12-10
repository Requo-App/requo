/** Business overview data: the home dashboard's queue summaries. */
import "server-only";

import {
  and,
  asc,
  desc,
  eq,
  gte,
  gt,
  isNotNull,
  isNull,
  lte,
  sql,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import type {
  BusinessDashboardSummaryData,
  BusinessOverviewData,
} from "@/features/businesses/types";
import {
  getEffectiveInquiryStatus,
  getOperationalInquiryCondition,
} from "@/features/inquiries/queries";
import {
  getEffectiveQuoteStatus,
  getOperationalQuoteCondition,
} from "@/features/quotes/queries";
import { getQuoteReminderKinds } from "@/features/quotes/utils";
import { getQuoteReminderDays } from "@/lib/config/limits";
import {
  getBusinessOverviewCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import { db } from "@/lib/db/client";
import { inquiries, quotes } from "@/lib/db/schema";

export const overviewQueueItemLimit = 4;

export function createEmptyBusinessOverviewData(): BusinessOverviewData {
  return {
    overdueInquiries: [],
    expiringSoonQuotes: [],
    newInquiries: [],
    recentAcceptedQuotes: [],
    declinedQuotes: [],
    draftQuotes: [],
    awaitingResponseQuotes: [],
    counts: {
      overdueInquiries: 0,
      expiringSoonQuotes: 0,
      newInquiries: 0,
      recentAcceptedQuotes: 0,
      declinedQuotes: 0,
      draftQuotes: 0,
      awaitingResponseQuotes: 0,
    },
  };
}

export function getFutureUtcDateString(daysAhead: number) {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

export async function _getBusinessOverviewData(
  businessId: string,
): Promise<BusinessOverviewData> {
  try {
    return await withCircuitBreaker(
      `dashboard:overview:${businessId}`,
      () => getCachedBusinessOverviewData(businessId),
    );
  } catch (error) {
    console.error(
      "Failed to load business overview data.",
      { businessId },
      error,
    );

    return createEmptyBusinessOverviewData();
  }
}

/**
 * Two-layer read (AGENTS.md "Performance & Caching"): the inner `"use cache"`
 * function handles cross-request reuse and tag invalidation, while this outer
 * `React.cache()` dedupes within a single request so the several dashboard
 * home regions needing overview data share one call instead of repeating it.
 */
export const getBusinessOverviewData = cache(_getBusinessOverviewData);

export async function getCachedBusinessOverviewData(
  businessId: string,
): Promise<BusinessOverviewData> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessOverviewCacheTags(businessId));

  const today = new Date().toISOString().slice(0, 10);
  const expiringSoonCutoff = getFutureUtcDateString(7);
  const isOverdueInquiry = sql`${getEffectiveInquiryStatus} = 'overdue'`;
  const isNewInquiry = sql`${getEffectiveInquiryStatus} = 'new'`;
  const totalCount = sql<number>`count(*) over ()`;

  const [
    overdueInquiries,
    expiringSoonQuotes,
    newInquiries,
    recentAcceptedQuotes,
    declinedQuotes,
    draftQuotes,
    awaitingResponseQuotes,
  ] = await Promise.all([
    db
      .select({
        id: inquiries.id,
        customerName: inquiries.customerName,
        customerEmail: inquiries.customerEmail,
        customerContactMethod: inquiries.customerContactMethod,
        customerContactHandle: inquiries.customerContactHandle,
        subject: inquiries.subject,
        status: getEffectiveInquiryStatus,
        submittedAt: inquiries.submittedAt,
        totalCount,
      })
      .from(inquiries)
      .where(
        and(
          eq(inquiries.businessId, businessId),
          getOperationalInquiryCondition(),
          isOverdueInquiry,
        ),
      )
      .orderBy(
        asc(inquiries.requestedDeadline),
        asc(inquiries.submittedAt),
        asc(inquiries.createdAt),
      )
      .limit(overviewQueueItemLimit),
    db
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
        title: quotes.title,
        customerName: quotes.customerName,
        customerEmail: quotes.customerEmail,
        customerContactMethod: quotes.customerContactMethod,
        customerContactHandle: quotes.customerContactHandle,
        currency: quotes.currency,
        totalInCents: quotes.totalInCents,
        status: getEffectiveQuoteStatus,
        validUntil: quotes.validUntil,
        sentAt: quotes.sentAt,
        acceptedAt: quotes.acceptedAt,
        customerRespondedAt: quotes.customerRespondedAt,
        updatedAt: quotes.updatedAt,
        totalCount,
      })
      .from(quotes)
      .where(
        and(
          eq(quotes.businessId, businessId),
          getOperationalQuoteCondition(),
          sql`${getEffectiveQuoteStatus} = 'sent'::quote_status`,
          isNull(quotes.customerRespondedAt),
          gte(quotes.validUntil, today),
          lte(quotes.validUntil, expiringSoonCutoff),
        ),
      )
      .orderBy(asc(quotes.validUntil), desc(quotes.sentAt), desc(quotes.createdAt))
      .limit(overviewQueueItemLimit),
    db
      .select({
        id: inquiries.id,
        customerName: inquiries.customerName,
        customerEmail: inquiries.customerEmail,
        customerContactMethod: inquiries.customerContactMethod,
        customerContactHandle: inquiries.customerContactHandle,
        subject: inquiries.subject,
        status: getEffectiveInquiryStatus,
        submittedAt: inquiries.submittedAt,
        totalCount,
      })
      .from(inquiries)
      .where(
        and(
          eq(inquiries.businessId, businessId),
          getOperationalInquiryCondition(),
          isNewInquiry,
        ),
      )
      .orderBy(asc(inquiries.submittedAt), asc(inquiries.createdAt))
      .limit(overviewQueueItemLimit),
    db
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
        title: quotes.title,
        customerName: quotes.customerName,
        customerEmail: quotes.customerEmail,
        customerContactMethod: quotes.customerContactMethod,
        customerContactHandle: quotes.customerContactHandle,
        currency: quotes.currency,
        totalInCents: quotes.totalInCents,
        status: getEffectiveQuoteStatus,
        validUntil: quotes.validUntil,
        sentAt: quotes.sentAt,
        acceptedAt: quotes.acceptedAt,
        customerRespondedAt: quotes.customerRespondedAt,
        updatedAt: quotes.updatedAt,
        totalCount,
      })
      .from(quotes)
      .where(
        and(
          eq(quotes.businessId, businessId),
          getOperationalQuoteCondition(),
          eq(quotes.status, "accepted"),
          isNotNull(quotes.acceptedAt),
        ),
      )
      .orderBy(desc(quotes.acceptedAt), desc(quotes.createdAt))
      .limit(overviewQueueItemLimit),
    db
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
        title: quotes.title,
        customerName: quotes.customerName,
        customerEmail: quotes.customerEmail,
        customerContactMethod: quotes.customerContactMethod,
        customerContactHandle: quotes.customerContactHandle,
        currency: quotes.currency,
        totalInCents: quotes.totalInCents,
        status: getEffectiveQuoteStatus,
        validUntil: quotes.validUntil,
        sentAt: quotes.sentAt,
        acceptedAt: quotes.acceptedAt,
        customerRespondedAt: quotes.customerRespondedAt,
        updatedAt: quotes.updatedAt,
        totalCount,
      })
      .from(quotes)
      .where(
        and(
          eq(quotes.businessId, businessId),
          getOperationalQuoteCondition(),
          eq(quotes.status, "rejected"),
          isNotNull(quotes.customerRespondedAt),
        ),
      )
      .orderBy(desc(quotes.customerRespondedAt), desc(quotes.createdAt))
      .limit(overviewQueueItemLimit),
    db
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
        title: quotes.title,
        customerName: quotes.customerName,
        customerEmail: quotes.customerEmail,
        customerContactMethod: quotes.customerContactMethod,
        customerContactHandle: quotes.customerContactHandle,
        currency: quotes.currency,
        totalInCents: quotes.totalInCents,
        status: getEffectiveQuoteStatus,
        validUntil: quotes.validUntil,
        sentAt: quotes.sentAt,
        acceptedAt: quotes.acceptedAt,
        customerRespondedAt: quotes.customerRespondedAt,
        updatedAt: quotes.updatedAt,
        totalCount,
      })
      .from(quotes)
      .where(
        and(
          eq(quotes.businessId, businessId),
          getOperationalQuoteCondition(),
          eq(getEffectiveQuoteStatus, "draft")
        ),
      )
      .orderBy(desc(quotes.updatedAt), desc(quotes.createdAt))
      .limit(overviewQueueItemLimit),
    db
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
        title: quotes.title,
        customerName: quotes.customerName,
        customerEmail: quotes.customerEmail,
        customerContactMethod: quotes.customerContactMethod,
        customerContactHandle: quotes.customerContactHandle,
        currency: quotes.currency,
        totalInCents: quotes.totalInCents,
        status: getEffectiveQuoteStatus,
        validUntil: quotes.validUntil,
        sentAt: quotes.sentAt,
        acceptedAt: quotes.acceptedAt,
        customerRespondedAt: quotes.customerRespondedAt,
        updatedAt: quotes.updatedAt,
        totalCount,
      })
      .from(quotes)
      .where(
        and(
          eq(quotes.businessId, businessId),
          getOperationalQuoteCondition(),
          sql`${getEffectiveQuoteStatus} = 'sent'::quote_status`,
          isNull(quotes.customerRespondedAt),
          gt(quotes.validUntil, expiringSoonCutoff),
        ),
      )
      .orderBy(asc(quotes.sentAt), asc(quotes.createdAt))
      .limit(overviewQueueItemLimit),
  ]);

  function withQuoteReminders<
    T extends {
      status: (typeof expiringSoonQuotes)[number]["status"];
      sentAt: Date | null;
      customerRespondedAt: Date | null;
      validUntil: string;
      totalCount: number;
    },
  >(quote: T) {
    const { totalCount, ...row } = quote;

    void totalCount;

    return {
      ...row,
      reminders: getQuoteReminderKinds({
        status: row.status,
        sentAt: row.sentAt,
        customerRespondedAt: row.customerRespondedAt,
        validUntil: row.validUntil,
        followUpReminderDays: getQuoteReminderDays().followUp,
        expiringSoonReminderDays: getQuoteReminderDays().expiringSoon,
      }),
    };
  }

  function stripTotalCount<T extends { totalCount: number }>(row: T) {
    const { totalCount, ...rest } = row;

    void totalCount;

    return rest;
  }

  return {
    overdueInquiries: overdueInquiries.map(stripTotalCount),
    expiringSoonQuotes: expiringSoonQuotes.map(withQuoteReminders),
    newInquiries: newInquiries.map(stripTotalCount),
    recentAcceptedQuotes: recentAcceptedQuotes.map(withQuoteReminders),
    declinedQuotes: declinedQuotes.map(withQuoteReminders),
    draftQuotes: draftQuotes.map(withQuoteReminders),
    awaitingResponseQuotes: awaitingResponseQuotes.map(withQuoteReminders),
    counts: {
      overdueInquiries: Number(overdueInquiries[0]?.totalCount ?? 0),
      expiringSoonQuotes: Number(expiringSoonQuotes[0]?.totalCount ?? 0),
      newInquiries: Number(newInquiries[0]?.totalCount ?? 0),
      recentAcceptedQuotes: Number(recentAcceptedQuotes[0]?.totalCount ?? 0),
      declinedQuotes: Number(declinedQuotes[0]?.totalCount ?? 0),
      draftQuotes: Number(draftQuotes[0]?.totalCount ?? 0),
      awaitingResponseQuotes: Number(awaitingResponseQuotes[0]?.totalCount ?? 0),
    },
  };
}

