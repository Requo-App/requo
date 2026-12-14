/**
 * Quote detail slices: cached core/items/activities reads and their public getters.
 */
import "server-only";

import {
  and,
  asc,
  desc,
  eq,
  isNull,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { db } from "@/lib/db/client";
import {
  activityLogs,
  inquiries,
  quoteItems,
  quotes,
  user,
  } from "@/lib/db/schema";
import {
  getEffectiveInquiryStatus,
  getInquiryRecordState,
} from "@/features/inquiries/queries";
import {
  getBusinessQuoteDetailCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import type {
  DashboardQuoteActivity,
  DashboardQuoteDetailCore,
  DashboardQuoteItem,
} from "@/features/quotes/types";
import { getQuoteReminderKinds } from "@/features/quotes/utils";
import { getQuoteReminderDays } from "@/lib/config/limits";
import {
  tryResolveStoredQuotePublicToken,
} from "@/features/quotes/token-storage";

import { scheduleExpiredQuotesSyncForBusiness, getEffectiveQuoteStatus } from "./queries-shared";

export type GetQuoteDetailForBusinessInput = {
  businessId: string;
  quoteId: string;
};

/**
 * Core slice of the quote detail: the quote row plus its linked inquiry and
 * derived reminders.
 *
 * Split out of `getQuoteDetailForBusiness` so the detail page can paint its
 * header and sidebars from one indexed lookup while line items and activity
 * stream behind their own boundaries. Shares
 * `getBusinessQuoteDetailCacheTags` with the aggregate, so every existing
 * quote mutation still invalidates it.
 */
export async function getCachedQuoteDetailCore({
  businessId,
  quoteId,
}: GetQuoteDetailForBusinessInput): Promise<DashboardQuoteDetailCore | null> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessQuoteDetailCacheTags(businessId, quoteId));

  const [quote] = await db
    .select({
      id: quotes.id,
      businessId: quotes.businessId,
      inquiryId: quotes.inquiryId,
      quoteNumber: quotes.quoteNumber,
      publicToken: quotes.publicToken,
      title: quotes.title,
      customerName: quotes.customerName,
      customerEmail: quotes.customerEmail,
      customerContactMethod: quotes.customerContactMethod,
      customerContactHandle: quotes.customerContactHandle,
      currency: quotes.currency,
      notes: quotes.notes,
      terms: quotes.terms,
      subtotalInCents: quotes.subtotalInCents,
      discountInCents: quotes.discountInCents,
      taxInCents: quotes.taxInCents,
      taxLabel: quotes.taxLabel,
      totalInCents: quotes.totalInCents,
      validUntil: quotes.validUntil,
      version: quotes.version,
      status: getEffectiveQuoteStatus,
      archivedAt: quotes.archivedAt,
      voidedAt: quotes.voidedAt,
      sentAt: quotes.sentAt,
      acceptedAt: quotes.acceptedAt,
      completedAt: quotes.completedAt,
      canceledAt: quotes.canceledAt,
      cancellationReason: quotes.cancellationReason,
      cancellationNote: quotes.cancellationNote,
      publicViewedAt: quotes.publicViewedAt,
      customerRespondedAt: quotes.customerRespondedAt,
      customerResponseMessage: quotes.customerResponseMessage,
      autoFollowUpEnabled: quotes.autoFollowUpEnabled,
      autoFollowUpDelayDays: quotes.autoFollowUpDelayDays,
      autoFollowUpMaxAttempts: quotes.autoFollowUpMaxAttempts,
      autoFollowUpAttempts: quotes.autoFollowUpAttempts,
      autoFollowUpLastSentAt: quotes.autoFollowUpLastSentAt,
      autoFollowUpStoppedAt: quotes.autoFollowUpStoppedAt,
      createdAt: quotes.createdAt,
      updatedAt: quotes.updatedAt,
      aiReadiness: quotes.aiReadiness,
      aiAcknowledgedAt: quotes.aiAcknowledgedAt,
      linkedInquiryId: inquiries.id,
      linkedInquiryCustomerName: inquiries.customerName,
      linkedInquiryCustomerEmail: inquiries.customerEmail,
      linkedInquiryCustomerContactMethod: inquiries.customerContactMethod,
      linkedInquiryCustomerContactHandle: inquiries.customerContactHandle,
      linkedInquirySubject: inquiries.subject,
      linkedInquiryRequestedDeadline: inquiries.requestedDeadline,
      linkedInquiryStatus: getEffectiveInquiryStatus,
      linkedInquiryRecordState: getInquiryRecordState,
      linkedInquiryDetails: inquiries.details,
      linkedInquiryBudgetText: inquiries.budgetText,
    })
    .from(quotes)
    .leftJoin(inquiries, eq(quotes.inquiryId, inquiries.id))
    .where(
      and(
        eq(quotes.id, quoteId),
        eq(quotes.businessId, businessId),
        isNull(quotes.deletedAt),
      ),
    )
    .limit(1);

  if (!quote) {
    return null;
  }

  return {
    id: quote.id,
    businessId: quote.businessId,
    inquiryId: quote.inquiryId,
    quoteNumber: quote.quoteNumber,
    publicToken: tryResolveStoredQuotePublicToken(quote),
    title: quote.title,
    customerName: quote.customerName,
    customerEmail: quote.customerEmail,
    customerContactMethod: quote.customerContactMethod,
    customerContactHandle: quote.customerContactHandle,
    currency: quote.currency,
    notes: quote.notes,
    terms: quote.terms,
    subtotalInCents: quote.subtotalInCents,
    discountInCents: quote.discountInCents,
    taxInCents: quote.taxInCents,
    taxLabel: quote.taxLabel,
    totalInCents: quote.totalInCents,
    validUntil: quote.validUntil,
    version: quote.version,
    status: quote.status,
    archivedAt: quote.archivedAt,
    voidedAt: quote.voidedAt,
    sentAt: quote.sentAt,
    acceptedAt: quote.acceptedAt,
    completedAt: quote.completedAt,
    canceledAt: quote.canceledAt,
    cancellationReason: quote.cancellationReason,
    cancellationNote: quote.cancellationNote,
    publicViewedAt: quote.publicViewedAt,
    customerRespondedAt: quote.customerRespondedAt,
    customerResponseMessage: quote.customerResponseMessage,
    autoFollowUpEnabled: quote.autoFollowUpEnabled,
    autoFollowUpDelayDays: quote.autoFollowUpDelayDays,
    autoFollowUpMaxAttempts: quote.autoFollowUpMaxAttempts,
    autoFollowUpAttempts: quote.autoFollowUpAttempts,
    autoFollowUpLastSentAt: quote.autoFollowUpLastSentAt,
    autoFollowUpStoppedAt: quote.autoFollowUpStoppedAt,
    createdAt: quote.createdAt,
    updatedAt: quote.updatedAt,
    aiReadiness: quote.aiReadiness,
    aiAcknowledgedAt: quote.aiAcknowledgedAt,
    linkedInquiry: quote.linkedInquiryId
      ? {
          id: quote.linkedInquiryId,
          customerName: quote.linkedInquiryCustomerName!,
          customerEmail: quote.linkedInquiryCustomerEmail!,
          customerContactMethod: quote.linkedInquiryCustomerContactMethod!,
          customerContactHandle: quote.linkedInquiryCustomerContactHandle!,
          subject: quote.linkedInquirySubject ?? null,
          requestedDeadline: quote.linkedInquiryRequestedDeadline ?? null,
          status: quote.linkedInquiryStatus!,
          recordState: quote.linkedInquiryRecordState!,
          details: quote.linkedInquiryDetails ?? "",
          budgetText: quote.linkedInquiryBudgetText ?? null,
        }
      : null,
    reminders: getQuoteReminderKinds({
      status: quote.status,
      sentAt: quote.sentAt,
      customerRespondedAt: quote.customerRespondedAt,
      validUntil: quote.validUntil,
      followUpReminderDays: getQuoteReminderDays().followUp,
      expiringSoonReminderDays: getQuoteReminderDays().expiringSoon,
    }),
  };
}

export async function getCachedQuoteItems({
  businessId,
  quoteId,
}: GetQuoteDetailForBusinessInput): Promise<DashboardQuoteItem[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessQuoteDetailCacheTags(businessId, quoteId));

  return db
    .select({
      id: quoteItems.id,
      description: quoteItems.description,
      quantity: quoteItems.quantity,
      unitPriceInCents: quoteItems.unitPriceInCents,
      lineTotalInCents: quoteItems.lineTotalInCents,
      position: quoteItems.position,
    })
    .from(quoteItems)
    .where(
      and(
        eq(quoteItems.businessId, businessId),
        eq(quoteItems.quoteId, quoteId),
      ),
    )
    .orderBy(asc(quoteItems.position), asc(quoteItems.createdAt));
}

export async function getCachedQuoteActivities({
  businessId,
  quoteId,
}: GetQuoteDetailForBusinessInput): Promise<DashboardQuoteActivity[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessQuoteDetailCacheTags(businessId, quoteId));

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
        eq(activityLogs.quoteId, quoteId),
      ),
    )
    .orderBy(desc(activityLogs.createdAt));
}

/**
 * Core slice, for the quote detail page's frame region.
 *
 * Keeps the expired-quote sync that `getQuoteDetailForBusiness` schedules,
 * so opening the detail page still nudges stale quotes.
 */
export async function getQuoteDetailCoreForBusiness({
  businessId,
  quoteId,
}: GetQuoteDetailForBusinessInput): Promise<DashboardQuoteDetailCore | null> {
  scheduleExpiredQuotesSyncForBusiness(businessId);

  return getCachedQuoteDetailCore({ businessId, quoteId });
}

/** Line items, for the quote detail page's own streaming regions. */
export async function getQuoteItemsForBusiness({
  businessId,
  quoteId,
}: GetQuoteDetailForBusinessInput): Promise<DashboardQuoteItem[]> {
  return getCachedQuoteItems({ businessId, quoteId });
}

/** Activity log, for the quote detail page's activity region. */
export async function getQuoteActivitiesForBusiness({
  businessId,
  quoteId,
}: GetQuoteDetailForBusinessInput): Promise<DashboardQuoteActivity[]> {
  return getCachedQuoteActivities({ businessId, quoteId });
}
