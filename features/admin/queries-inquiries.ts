/**
 * Admin inquiry queries: inquiry list/search and detail surfaces (messages, notes, attachments, linked quotes).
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
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import {
  adminInquiriesListFiltersSchema,
  type AdminInquiriesListFilters,
} from "@/features/admin/schemas";
import type {
  AdminInquiryAttachment,
  AdminInquiryDetailCore,
  AdminInquiryLinkedQuote,
  AdminInquiryMessage,
  AdminInquiryNote,
  AdminInquiryRow,
  AdminPaginatedResult,
} from "@/features/admin/types";
import { type InquiryStatus } from "@/features/inquiries/types";
import {
  getEffectiveInquiryStatus,
  getInquiryRecordState,
} from "@/features/inquiries/status-sql";
import type { InquiryRecordState } from "@/features/inquiries/types";
import { type QuoteStatus } from "@/features/quotes/types";
import { db } from "@/lib/db/client";
import {
  businesses,
  inquiries,
  inquiryAttachments,
  inquiryMessages,
  inquiryNotes,
  quotes,
  user,
} from "@/lib/db/schema";

import { toOffset } from "./queries-shared";
import { likePattern } from "@/lib/sql-patterns";

/* ── Inquiries ─────────────────────────────────────────────────────────── */

function buildInquirySearchCondition(search: string) {
  const pattern = likePattern(search);

  return or(
    ilike(inquiries.customerName, pattern),
    ilike(inquiries.customerEmail, pattern),
    ilike(inquiries.subject, pattern),
  );
}

async function listAdminInquiriesInner(
  filters: AdminInquiriesListFilters,
): Promise<AdminPaginatedResult<AdminInquiryRow>> {
  const { page, pageSize, search, status } = filters;
  const offset = toOffset(page, pageSize);

  const conditions = [isNull(inquiries.deletedAt)];

  if (search) {
    const searchCondition = buildInquirySearchCondition(search);

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  if (status === "archived") {
    // Archiving writes `archivedAt`, never the status column.
    conditions.push(isNotNull(inquiries.archivedAt));
  } else if (status) {
    // Match the status the product actually shows: a stored `new` reads as
    // `waiting` after 48 hours and as `overdue` once the deadline passes.
    // Archived records are excluded — the `archived` filter above is the
    // only way to see them.
    conditions.push(sql`${getEffectiveInquiryStatus} = ${status}`);
    conditions.push(isNull(inquiries.archivedAt));
  } else {
    // The default list shows live records, like the business dashboard.
    conditions.push(isNull(inquiries.archivedAt));
  }

  const where = and(...conditions);

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: inquiries.id,
        subject: inquiries.subject,
        customerName: inquiries.customerName,
        customerEmail: inquiries.customerEmail,
        status: getEffectiveInquiryStatus,
        recordState: getInquiryRecordState,
        submittedAt: inquiries.submittedAt,
        businessId: inquiries.businessId,
        businessName: businesses.name,
      })
      .from(inquiries)
      .innerJoin(businesses, eq(businesses.id, inquiries.businessId))
      .where(where)
      .orderBy(desc(inquiries.submittedAt), desc(inquiries.id))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(inquiries).where(where),
  ]);

  return {
    items: rows.map(
      (row): AdminInquiryRow => ({
        id: row.id,
        subject: row.subject,
        customerName: row.customerName,
        customerEmail: row.customerEmail,
        status: row.status as InquiryStatus,
        recordState: row.recordState as InquiryRecordState,
        submittedAt: row.submittedAt,
        businessId: row.businessId,
        businessName: row.businessName,
      }),
    ),
    total: Number(totalRows[0]?.count ?? 0),
  };
}

/**
 * Paginated cross-business inquiry list for `/admin/inquiries`.
 *
 * Soft-deleted rows are excluded. Search matches customer name, customer
 * email, or subject as a case-insensitive substring. Default ordering is
 * `submittedAt` DESC.
 */
export const listAdminInquiries = cache(
  async (
    input: AdminInquiriesListFilters,
  ): Promise<AdminPaginatedResult<AdminInquiryRow>> => {
    await requireAdminUser();

    const filters = adminInquiriesListFiltersSchema.parse(input);
    return listAdminInquiriesInner(filters);
  },
);

async function getAdminInquiryDetailCoreInner(
  inquiryId: string,
): Promise<AdminInquiryDetailCore | null> {
  const [row] = await db
    .select({
      id: inquiries.id,
      businessId: inquiries.businessId,
      subject: inquiries.subject,
      customerName: inquiries.customerName,
      customerEmail: inquiries.customerEmail,
      customerContactMethod: inquiries.customerContactMethod,
      customerContactHandle: inquiries.customerContactHandle,
      serviceCategory: inquiries.serviceCategory,
      requestedDeadline: inquiries.requestedDeadline,
      budgetText: inquiries.budgetText,
      details: inquiries.details,
      source: inquiries.source,
      quoteRequested: inquiries.quoteRequested,
      status: inquiries.status,
      submittedAt: inquiries.submittedAt,
      lastRespondedAt: inquiries.lastRespondedAt,
      archivedAt: inquiries.archivedAt,
      deletedAt: inquiries.deletedAt,
      qualificationScore: inquiries.qualificationScore,
      qualificationTemperature: inquiries.qualificationTemperature,
      aiAssisted: inquiries.aiAssisted,
      escalated: inquiries.escalated,
      businessName: businesses.name,
      businessSlug: businesses.slug,
      businessPlan: businesses.plan,
      ownerUserId: businesses.ownerUserId,
      ownerName: user.name,
      ownerEmail: user.email,
    })
    .from(inquiries)
    .innerJoin(businesses, eq(businesses.id, inquiries.businessId))
    .innerJoin(user, eq(user.id, businesses.ownerUserId))
    .where(eq(inquiries.id, inquiryId))
    .limit(1);

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    businessId: row.businessId,
    subject: row.subject,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    customerContactMethod: row.customerContactMethod,
    customerContactHandle: row.customerContactHandle,
    serviceCategory: row.serviceCategory,
    requestedDeadline: row.requestedDeadline,
    budgetText: row.budgetText,
    details: row.details,
    source: row.source,
    quoteRequested: row.quoteRequested,
    status: row.status as InquiryStatus,
    submittedAt: row.submittedAt,
    lastRespondedAt: row.lastRespondedAt,
    archivedAt: row.archivedAt,
    deletedAt: row.deletedAt,
    qualificationScore: row.qualificationScore,
    qualificationTemperature: row.qualificationTemperature,
    aiAssisted: row.aiAssisted,
    escalated: row.escalated,
    business: {
      id: row.businessId,
      name: row.businessName,
      slug: row.businessSlug,
      plan: row.businessPlan,
    },
    owner: {
      userId: row.ownerUserId,
      name: row.ownerName,
      email: row.ownerEmail,
    },
  };
}

async function getAdminInquiryMessagesInner(
  inquiryId: string,
): Promise<AdminInquiryMessage[]> {
  const messageRows = await db
    .select({
      id: inquiryMessages.id,
      role: inquiryMessages.role,
      content: inquiryMessages.content,
      status: inquiryMessages.status,
      createdAt: inquiryMessages.createdAt,
    })
    .from(inquiryMessages)
    .where(eq(inquiryMessages.inquiryId, inquiryId))
    .orderBy(asc(inquiryMessages.createdAt), asc(inquiryMessages.id))
    .limit(50);

  return messageRows.map((message) => ({
    id: message.id,
    role: message.role,
    content: message.content,
    status: message.status,
    createdAt: message.createdAt,
  }));
}

async function getAdminInquiryNotesInner(
  inquiryId: string,
): Promise<AdminInquiryNote[]> {
  const noteRows = await db
    .select({
      id: inquiryNotes.id,
      body: inquiryNotes.body,
      createdAt: inquiryNotes.createdAt,
      authorName: user.name,
      authorEmail: user.email,
    })
    .from(inquiryNotes)
    .leftJoin(user, eq(user.id, inquiryNotes.authorUserId))
    .where(eq(inquiryNotes.inquiryId, inquiryId))
    .orderBy(asc(inquiryNotes.createdAt), asc(inquiryNotes.id))
    .limit(50);

  return noteRows.map((note) => ({
    id: note.id,
    body: note.body,
    authorName: note.authorName,
    authorEmail: note.authorEmail,
    createdAt: note.createdAt,
  }));
}

async function getAdminInquiryAttachmentsInner(
  inquiryId: string,
): Promise<AdminInquiryAttachment[]> {
  const attachmentRows = await db
    .select({
      id: inquiryAttachments.id,
      fileName: inquiryAttachments.fileName,
      contentType: inquiryAttachments.contentType,
      fileSize: inquiryAttachments.fileSize,
      createdAt: inquiryAttachments.createdAt,
    })
    .from(inquiryAttachments)
    .where(eq(inquiryAttachments.inquiryId, inquiryId))
    .orderBy(asc(inquiryAttachments.createdAt), asc(inquiryAttachments.id))
    .limit(50);

  return attachmentRows.map((attachment) => ({
    id: attachment.id,
    fileName: attachment.fileName,
    contentType: attachment.contentType,
    fileSize: attachment.fileSize,
    createdAt: attachment.createdAt,
  }));
}

async function getAdminInquiryLinkedQuotesInner(
  inquiryId: string,
): Promise<AdminInquiryLinkedQuote[]> {
  const linkedQuoteRows = await db
    .select({
      id: quotes.id,
      quoteNumber: quotes.quoteNumber,
      status: quotes.status,
      totalInCents: quotes.totalInCents,
      currency: quotes.currency,
      sentAt: quotes.sentAt,
    })
    .from(quotes)
    .where(
      and(eq(quotes.inquiryId, inquiryId), isNull(quotes.deletedAt)),
    )
    .orderBy(desc(quotes.createdAt), desc(quotes.id))
    .limit(20);

  return linkedQuoteRows.map((quote) => ({
    id: quote.id,
    quoteNumber: quote.quoteNumber,
    status: quote.status as QuoteStatus,
    totalInCents: quote.totalInCents,
    currency: quote.currency,
    sentAt: quote.sentAt,
  }));
}

/**
 * Staged detail payloads for `/admin/inquiries/[inquiryId]`.
 *
 * The core row (identity, request, customer, business) resolves from a
 * single indexed lookup so the header paints first; each feed streams
 * behind its own Suspense boundary.
 */
export const getAdminInquiryDetailCore = cache(
  async (inquiryId: string): Promise<AdminInquiryDetailCore | null> => {
    await requireAdminUser();

    return getAdminInquiryDetailCoreInner(inquiryId);
  },
);

export const getAdminInquiryMessages = cache(
  async (inquiryId: string): Promise<AdminInquiryMessage[]> => {
    await requireAdminUser();

    return getAdminInquiryMessagesInner(inquiryId);
  },
);

export const getAdminInquiryNotes = cache(
  async (inquiryId: string): Promise<AdminInquiryNote[]> => {
    await requireAdminUser();

    return getAdminInquiryNotesInner(inquiryId);
  },
);

export const getAdminInquiryAttachments = cache(
  async (inquiryId: string): Promise<AdminInquiryAttachment[]> => {
    await requireAdminUser();

    return getAdminInquiryAttachmentsInner(inquiryId);
  },
);

export const getAdminInquiryLinkedQuotes = cache(
  async (inquiryId: string): Promise<AdminInquiryLinkedQuote[]> => {
    await requireAdminUser();

    return getAdminInquiryLinkedQuotesInner(inquiryId);
  },
);
