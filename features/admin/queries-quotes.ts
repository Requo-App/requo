/**
 * Admin quote queries: quote list/search and detail surfaces (items, versions, revision requests, emails).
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
  ilike,
  isNull,
  like,
  or,
  sql,
} from "drizzle-orm";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import {
  adminQuotesListFiltersSchema,
  type AdminQuotesListFilters,
} from "@/features/admin/schemas";
import type {
  AdminPaginatedResult,
  AdminQuoteDetailCore,
  AdminQuoteEmail,
  AdminQuoteItem,
  AdminQuoteRevisionRequest,
  AdminQuoteRow,
  AdminQuoteVersion,
} from "@/features/admin/types";
import { type InquiryStatus } from "@/features/inquiries/types";
import { type QuoteRecordView, type QuoteStatus } from "@/features/quotes/types";
import {
  getEffectiveQuoteStatus,
  getQuoteRecordState,
} from "@/features/quotes/queries";
import { db } from "@/lib/db/client";
import {
  businesses,
  emailOutbox,
  inquiries,
  quoteItems,
  quoteRevisionRequests,
  quoteVersions,
  quotes,
  type EmailOutboxStatus,
} from "@/lib/db/schema";

import { toOffset } from "./queries-shared";
import { escapeLikePattern, likePattern } from "@/lib/sql-patterns";

/* ── Quotes ──────────────────────────────────────────────────────────────── */

function buildQuoteSearchCondition(search: string) {
  const pattern = likePattern(search);

  return or(
    ilike(quotes.quoteNumber, pattern),
    ilike(quotes.customerName, pattern),
    ilike(quotes.customerEmail, pattern),
  );
}

async function listAdminQuotesInner(
  filters: AdminQuotesListFilters,
): Promise<AdminPaginatedResult<AdminQuoteRow>> {
  const { page, pageSize, search, status } = filters;
  const offset = toOffset(page, pageSize);

  const conditions = [isNull(quotes.deletedAt)];

  if (search) {
    const searchCondition = buildQuoteSearchCondition(search);

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  if (status) {
    // `expired` is a derived status, not a stored one — match the effective
    // status the way the inquiry and invoice admin lists do.
    conditions.push(sql`${getEffectiveQuoteStatus} = ${status}::quote_status`);
  }

  const where = and(...conditions);

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: quotes.id,
        quoteNumber: quotes.quoteNumber,
        title: quotes.title,
        customerName: quotes.customerName,
        customerEmail: quotes.customerEmail,
        status: getEffectiveQuoteStatus,
        recordState: getQuoteRecordState,
        totalInCents: quotes.totalInCents,
        currency: quotes.currency,
        sentAt: quotes.sentAt,
        createdAt: quotes.createdAt,
        businessId: quotes.businessId,
        businessName: businesses.name,
      })
      .from(quotes)
      .innerJoin(businesses, eq(businesses.id, quotes.businessId))
      .where(where)
      .orderBy(desc(quotes.createdAt), desc(quotes.id))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(quotes).where(where),
  ]);

  return {
    items: rows.map(
      (row): AdminQuoteRow => ({
        id: row.id,
        quoteNumber: row.quoteNumber,
        title: row.title,
        customerName: row.customerName,
        customerEmail: row.customerEmail,
        status: row.status as QuoteStatus,
        recordState: row.recordState as QuoteRecordView,
        totalInCents: row.totalInCents,
        currency: row.currency,
        sentAt: row.sentAt,
        createdAt: row.createdAt,
        businessId: row.businessId,
        businessName: row.businessName,
      }),
    ),
    total: Number(totalRows[0]?.count ?? 0),
  };
}

/**
 * Paginated cross-business quote list for `/admin/quotes`.
 *
 * Soft-deleted rows are excluded. Search matches quote number, customer
 * name, or customer email as a case-insensitive substring. Default
 * ordering is `createdAt` DESC.
 */
export const listAdminQuotes = cache(
  async (
    input: AdminQuotesListFilters,
  ): Promise<AdminPaginatedResult<AdminQuoteRow>> => {
    await requireAdminUser();

    const filters = adminQuotesListFiltersSchema.parse(input);
    return listAdminQuotesInner(filters);
  },
);

async function getAdminQuoteDetailCoreInner(
  quoteId: string,
): Promise<AdminQuoteDetailCore | null> {
  const [row] = await db
    .select({
      id: quotes.id,
      businessId: quotes.businessId,
      inquiryId: quotes.inquiryId,
      quoteNumber: quotes.quoteNumber,
      title: quotes.title,
      customerName: quotes.customerName,
      customerEmail: quotes.customerEmail,
      customerContactMethod: quotes.customerContactMethod,
      customerContactHandle: quotes.customerContactHandle,
      status: getEffectiveQuoteStatus,
      recordState: getQuoteRecordState,
      currency: quotes.currency,
      notes: quotes.notes,
      terms: quotes.terms,
      subtotalInCents: quotes.subtotalInCents,
      discountInCents: quotes.discountInCents,
      taxInCents: quotes.taxInCents,
      totalInCents: quotes.totalInCents,
      sentAt: quotes.sentAt,
      acceptedAt: quotes.acceptedAt,
      publicViewedAt: quotes.publicViewedAt,
      customerRespondedAt: quotes.customerRespondedAt,
      customerResponseMessage: quotes.customerResponseMessage,
      validUntil: quotes.validUntil,
      version: quotes.version,
      autoFollowUpEnabled: quotes.autoFollowUpEnabled,
      autoFollowUpDelayDays: quotes.autoFollowUpDelayDays,
      autoFollowUpMaxAttempts: quotes.autoFollowUpMaxAttempts,
      autoFollowUpAttempts: quotes.autoFollowUpAttempts,
      autoFollowUpLastSentAt: quotes.autoFollowUpLastSentAt,
      autoFollowUpStoppedAt: quotes.autoFollowUpStoppedAt,
      createdAt: quotes.createdAt,
      updatedAt: quotes.updatedAt,
      businessName: businesses.name,
      businessSlug: businesses.slug,
      businessPlan: businesses.plan,
      inquirySubject: inquiries.subject,
      inquiryCustomerName: inquiries.customerName,
      inquiryStatus: inquiries.status,
    })
    .from(quotes)
    .innerJoin(businesses, eq(businesses.id, quotes.businessId))
    .leftJoin(inquiries, eq(inquiries.id, quotes.inquiryId))
    .where(eq(quotes.id, quoteId))
    .limit(1);

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    businessId: row.businessId,
    inquiryId: row.inquiryId,
    quoteNumber: row.quoteNumber,
    title: row.title,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    customerContactMethod: row.customerContactMethod,
    customerContactHandle: row.customerContactHandle,
    status: row.status as QuoteStatus,
    recordState: row.recordState as QuoteRecordView,
    currency: row.currency,
    notes: row.notes,
    terms: row.terms,
    subtotalInCents: row.subtotalInCents,
    discountInCents: row.discountInCents,
    taxInCents: row.taxInCents,
    totalInCents: row.totalInCents,
    sentAt: row.sentAt,
    acceptedAt: row.acceptedAt,
    publicViewedAt: row.publicViewedAt,
    customerRespondedAt: row.customerRespondedAt,
    customerResponseMessage: row.customerResponseMessage,
    validUntil: row.validUntil,
    version: row.version,
    autoFollowUp: {
      enabled: row.autoFollowUpEnabled,
      delayDays: row.autoFollowUpDelayDays,
      maxAttempts: row.autoFollowUpMaxAttempts,
      attempts: row.autoFollowUpAttempts,
      lastSentAt: row.autoFollowUpLastSentAt,
      stoppedAt: row.autoFollowUpStoppedAt,
    },
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    business: {
      id: row.businessId,
      name: row.businessName,
      slug: row.businessSlug,
      plan: row.businessPlan,
    },
    linkedInquiry:
      row.inquiryId === null
        ? null
        : {
            id: row.inquiryId,
            subject: row.inquirySubject,
            customerName: row.inquiryCustomerName ?? row.customerName,
            status: row.inquiryStatus as InquiryStatus,
          },
  };
}

async function getAdminQuoteItemsInner(
  quoteId: string,
): Promise<AdminQuoteItem[]> {
  const itemRows = await db
    .select({
      id: quoteItems.id,
      description: quoteItems.description,
      quantity: quoteItems.quantity,
      unitPriceInCents: quoteItems.unitPriceInCents,
      lineTotalInCents: quoteItems.lineTotalInCents,
      position: quoteItems.position,
    })
    .from(quoteItems)
    .where(eq(quoteItems.quoteId, quoteId))
    .orderBy(asc(quoteItems.position), asc(quoteItems.id))
    .limit(100);

  return itemRows.map((item) => ({
    id: item.id,
    description: item.description,
    quantity: item.quantity,
    unitPriceInCents: item.unitPriceInCents,
    lineTotalInCents: item.lineTotalInCents,
    position: item.position,
  }));
}

async function getAdminQuoteVersionsInner(
  quoteId: string,
): Promise<AdminQuoteVersion[]> {
  const versionRows = await db
    .select({
      id: quoteVersions.id,
      version: quoteVersions.version,
      title: quoteVersions.title,
      totalInCents: quoteVersions.totalInCents,
      currency: quoteVersions.currency,
      validUntil: quoteVersions.validUntil,
      createdAt: quoteVersions.createdAt,
    })
    .from(quoteVersions)
    .where(eq(quoteVersions.quoteId, quoteId))
    .orderBy(desc(quoteVersions.version))
    .limit(20);

  return versionRows.map((version) => ({
    id: version.id,
    version: version.version,
    title: version.title,
    totalInCents: version.totalInCents,
    currency: version.currency,
    validUntil: version.validUntil,
    createdAt: version.createdAt,
  }));
}

async function getAdminQuoteRevisionRequestsInner(
  quoteId: string,
): Promise<AdminQuoteRevisionRequest[]> {
  const revisionRows = await db
    .select({
      id: quoteRevisionRequests.id,
      version: quoteRevisionRequests.version,
      message: quoteRevisionRequests.message,
      status: quoteRevisionRequests.status,
      createdAt: quoteRevisionRequests.createdAt,
      resolvedAt: quoteRevisionRequests.resolvedAt,
    })
    .from(quoteRevisionRequests)
    .where(eq(quoteRevisionRequests.quoteId, quoteId))
    .orderBy(desc(quoteRevisionRequests.createdAt), desc(quoteRevisionRequests.id))
    .limit(20);

  return revisionRows.map((request) => ({
    id: request.id,
    version: request.version,
    message: request.message,
    status: request.status,
    createdAt: request.createdAt,
    resolvedAt: request.resolvedAt,
  }));
}

async function getAdminQuoteEmailsInner(
  quoteId: string,
  businessId: string,
): Promise<AdminQuoteEmail[]> {
  // Delivery emails for this quote share an idempotency-key prefix
  // (`quote:<id>:sent:*` for the send, `auto-followup:<id>:attempt:*`
  // for follow-ups), so a prefix LIKE hits the unique key's btree
  // instead of scanning. Scoped to the business, newest first.
  const emailRows = await db
    .select({
      id: emailOutbox.id,
      subject: emailOutbox.subject,
      status: emailOutbox.status,
      provider: emailOutbox.provider,
      sentAt: emailOutbox.sentAt,
      createdAt: emailOutbox.createdAt,
      attempts: emailOutbox.attempts,
    })
    .from(emailOutbox)
    .where(
      and(
        eq(emailOutbox.businessId, businessId),
        or(
          like(
            emailOutbox.idempotencyKey,
            `quote:${escapeLikePattern(quoteId)}:%`,
          ),
          like(
            emailOutbox.idempotencyKey,
            `auto-followup:${escapeLikePattern(quoteId)}:%`,
          ),
        ),
      ),
    )
    .orderBy(desc(emailOutbox.createdAt), desc(emailOutbox.id))
    .limit(10);

  return emailRows.map((email) => ({
    id: email.id,
    subject: email.subject,
    status: email.status as EmailOutboxStatus,
    provider: email.provider,
    sentAt: email.sentAt,
    createdAt: email.createdAt,
    attempts: email.attempts,
  }));
}

/**
 * Staged detail payloads for `/admin/quotes/[quoteId]`.
 *
 * The core row (identity, amounts, delivery timestamps, linked inquiry)
 * paints the header and key sections first; items, versions, revision
 * requests, and delivery emails each stream behind their own boundary.
 */
export const getAdminQuoteDetailCore = cache(
  async (quoteId: string): Promise<AdminQuoteDetailCore | null> => {
    await requireAdminUser();

    return getAdminQuoteDetailCoreInner(quoteId);
  },
);

export const getAdminQuoteItems = cache(
  async (quoteId: string): Promise<AdminQuoteItem[]> => {
    await requireAdminUser();

    return getAdminQuoteItemsInner(quoteId);
  },
);

export const getAdminQuoteVersions = cache(
  async (quoteId: string): Promise<AdminQuoteVersion[]> => {
    await requireAdminUser();

    return getAdminQuoteVersionsInner(quoteId);
  },
);

export const getAdminQuoteRevisionRequests = cache(
  async (quoteId: string): Promise<AdminQuoteRevisionRequest[]> => {
    await requireAdminUser();

    return getAdminQuoteRevisionRequestsInner(quoteId);
  },
);

export const getAdminQuoteEmails = cache(
  async (quoteId: string, businessId: string): Promise<AdminQuoteEmail[]> => {
    await requireAdminUser();

    return getAdminQuoteEmailsInner(quoteId, businessId);
  },
);
