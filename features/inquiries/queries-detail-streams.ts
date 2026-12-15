/** Inquiry detail stream slices: notes, activities, related quotes. */
/**
 * Inquiry detail slices (core, attachments, notes, activities, related
 * quotes), intake gaps, and editor service option lookups.
 */
import "server-only";

import {
  and,
  desc,
  eq,
  isNull,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import {
  getEffectiveInquiryStatus as effectiveInquiryStatus,
  getInquiryRecordState as inquiryRecordState,
} from "@/features/inquiries/status-sql";

export const getEffectiveInquiryStatus = effectiveInquiryStatus;
export const getInquiryRecordState = inquiryRecordState;
import {
  getBusinessInquiryDetailCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  inquiryNotes,
  quotes,
  user,
  } from "@/lib/db/schema";
import type {
  DashboardInquiryActivity,
  DashboardInquiryNote,
  DashboardInquiryRelatedQuotes,
} from "@/features/inquiries/types";

import type { GetInquiryDetailForBusinessInput } from "./queries-detail-core";

export async function getCachedInquiryNotes({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryNote[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInquiryDetailCacheTags(businessId, inquiryId));

  return db
    .select({
      id: inquiryNotes.id,
      body: inquiryNotes.body,
      createdAt: inquiryNotes.createdAt,
      authorName: user.name,
      authorEmail: user.email,
    })
    .from(inquiryNotes)
    .leftJoin(user, eq(inquiryNotes.authorUserId, user.id))
    .where(
      and(
        eq(inquiryNotes.businessId, businessId),
        eq(inquiryNotes.inquiryId, inquiryId),
      ),
    )
    .orderBy(desc(inquiryNotes.createdAt));
}

export async function getCachedInquiryActivities({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryActivity[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInquiryDetailCacheTags(businessId, inquiryId));

  return db
    .select({
      id: activityLogs.id,
      type: activityLogs.type,
      summary: activityLogs.summary,
      createdAt: activityLogs.createdAt,
      actorName: user.name,
    })
    .from(activityLogs)
    .leftJoin(user, eq(activityLogs.actorUserId, user.id))
    .where(
      and(
        eq(activityLogs.businessId, businessId),
        eq(activityLogs.inquiryId, inquiryId),
      ),
    )
    .orderBy(desc(activityLogs.createdAt));
}

export async function getCachedInquiryRelatedQuotes({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryRelatedQuotes | null> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInquiryDetailCacheTags(businessId, inquiryId));

  const relatedQuoteRows = await db
    .select({
      id: quotes.id,
      status: quotes.status,
      quoteNumber: quotes.quoteNumber,
      totalInCents: quotes.totalInCents,
      createdAt: quotes.createdAt,
    })
    .from(quotes)
    .where(
      and(
        eq(quotes.businessId, businessId),
        eq(quotes.inquiryId, inquiryId),
        isNull(quotes.deletedAt),
      ),
    )
    .orderBy(desc(quotes.createdAt));

  return relatedQuoteRows.length
    ? {
        latest: relatedQuoteRows[0],
        all: relatedQuoteRows,
        count: relatedQuoteRows.length,
      }
    : null;
}

