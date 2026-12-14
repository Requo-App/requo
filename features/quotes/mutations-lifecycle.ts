/**
 * Quote record-state lifecycle: draft delete, archive, restore, void.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq } from "drizzle-orm";

import { writeAuditLog } from "@/features/audit/mutations";
import { terminateRecurringFollowUpsForRecords } from "@/features/follow-ups/mutations";
import { db } from "@/lib/db/client";
import {
  quotes,
  businesses,
  } from "@/lib/db/schema";
import { archiveQuoteDiscussionsForQuoteIds } from "@/features/quote-discussions/mutations";

import { getStoredEffectiveQuoteStatus, insertQuoteActivity, expireQuoteRows, type UpdateQuoteRecordStateForBusinessInput } from "./mutations-shared";

export async function deleteDraftQuoteForBusiness({
  businessId,
  quoteId,
  actorUserId,
}: UpdateQuoteRecordStateForBusinessInput) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingQuote] = await tx
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
        status: quotes.status,
        validUntil: quotes.validUntil,
        archivedAt: quotes.archivedAt,
        deletedAt: quotes.deletedAt,
        businessId: businesses.id,
        title: quotes.title,
        customerName: quotes.customerName,
      })
      .from(quotes)
      .innerJoin(businesses, eq(quotes.businessId, businesses.id))
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)))
      .limit(1);

    if (!existingQuote) {
      return null;
    }

    const effectiveStatus = getStoredEffectiveQuoteStatus(
      existingQuote.status,
      existingQuote.validUntil,
    );

    if (existingQuote.deletedAt) {
      return {
        deleted: false,
        locked: false,
        inquiryId: existingQuote.inquiryId,
        quoteNumber: existingQuote.quoteNumber,
        status: effectiveStatus,
      };
    }

    if (existingQuote.archivedAt || effectiveStatus !== "draft") {
      return {
        deleted: false,
        locked: true,
        lockedReason: existingQuote.archivedAt ? "archived" : "lifecycle",
        inquiryId: existingQuote.inquiryId,
        quoteNumber: existingQuote.quoteNumber,
        status: effectiveStatus,
      } as const;
    }

    await tx
      .update(quotes)
      .set({
        deletedAt: now,
        deletedBy: actorUserId,
        updatedAt: now,
      })
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)));

    await insertQuoteActivity(tx, {
      businessId,
      inquiryId: existingQuote.inquiryId,
      quoteId,
      actorUserId,
      type: "quote.deleted_draft",
      summary: `Draft quote ${existingQuote.quoteNumber} deleted.`,
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
      },
      now,
    });

    await writeAuditLog(tx, {
      businessId: existingQuote.businessId,
      actorUserId,
      entityType: "quote",
      entityId: quoteId,
      action: "quote.draft_deleted",
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
        title: existingQuote.title,
        customerName: existingQuote.customerName,
      },
      createdAt: now,
    });

    return {
      deleted: true,
      locked: false,
      inquiryId: existingQuote.inquiryId,
      quoteNumber: existingQuote.quoteNumber,
      status: effectiveStatus,
    } as const;
  });
}

export async function archiveQuoteForBusiness({
  businessId,
  quoteId,
  actorUserId,
}: UpdateQuoteRecordStateForBusinessInput) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingQuote] = await tx
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
        status: quotes.status,
        validUntil: quotes.validUntil,
        archivedAt: quotes.archivedAt,
        deletedAt: quotes.deletedAt,
      })
      .from(quotes)
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)))
      .limit(1);

    if (!existingQuote || existingQuote.deletedAt) {
      return null;
    }

    const effectiveStatus = getStoredEffectiveQuoteStatus(
      existingQuote.status,
      existingQuote.validUntil,
    );

    if (effectiveStatus === "draft") {
      return {
        changed: false,
        locked: true,
        lockedReason: "draft",
        inquiryId: existingQuote.inquiryId,
        quoteNumber: existingQuote.quoteNumber,
        status: effectiveStatus,
      } as const;
    }

    if (existingQuote.archivedAt) {
      return {
        changed: false,
        locked: false,
        inquiryId: existingQuote.inquiryId,
        quoteNumber: existingQuote.quoteNumber,
        status: effectiveStatus,
      };
    }

    await tx
      .update(quotes)
      .set({
        archivedAt: now,
        archivedBy: actorUserId,
        updatedAt: now,
      })
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)));

    await insertQuoteActivity(tx, {
      businessId,
      inquiryId: existingQuote.inquiryId,
      quoteId,
      actorUserId,
      type: "quote.archived",
      summary: `Quote ${existingQuote.quoteNumber} archived.`,
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
        status: effectiveStatus,
      },
      now,
    });

    await writeAuditLog(tx, {
      businessId,
      actorUserId,
      entityType: "quote",
      entityId: quoteId,
      action: "quote.archived",
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
        status: effectiveStatus,
      },
      createdAt: now,
    });

    return {
      changed: true,
      locked: false,
      inquiryId: existingQuote.inquiryId,
      quoteNumber: existingQuote.quoteNumber,
      status: effectiveStatus,
    };
  });
}

export async function restoreArchivedQuoteForBusiness({
  businessId,
  quoteId,
  actorUserId,
}: UpdateQuoteRecordStateForBusinessInput) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingQuote] = await tx
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
        status: quotes.status,
        validUntil: quotes.validUntil,
        archivedAt: quotes.archivedAt,
        deletedAt: quotes.deletedAt,
      })
      .from(quotes)
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)))
      .limit(1);

    if (!existingQuote || existingQuote.deletedAt) {
      return null;
    }

    const effectiveStatus = getStoredEffectiveQuoteStatus(
      existingQuote.status,
      existingQuote.validUntil,
    );

    if (!existingQuote.archivedAt) {
      return {
        changed: false,
        locked: false,
        inquiryId: existingQuote.inquiryId,
        quoteNumber: existingQuote.quoteNumber,
        status: effectiveStatus,
      };
    }

    await tx
      .update(quotes)
      .set({
        archivedAt: null,
        archivedBy: null,
        updatedAt: now,
      })
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)));

    await insertQuoteActivity(tx, {
      businessId,
      inquiryId: existingQuote.inquiryId,
      quoteId,
      actorUserId,
      type: "quote.unarchived",
      summary: `Quote ${existingQuote.quoteNumber} restored to active.`,
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
        status: effectiveStatus,
      },
      now,
    });

    await writeAuditLog(tx, {
      businessId,
      actorUserId,
      entityType: "quote",
      entityId: quoteId,
      action: "quote.unarchived",
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
        status: effectiveStatus,
      },
      createdAt: now,
    });

    return {
      changed: true,
      locked: false,
      inquiryId: existingQuote.inquiryId,
      quoteNumber: existingQuote.quoteNumber,
      status: effectiveStatus,
    };
  });
}

export async function voidQuoteForBusiness({
  businessId,
  quoteId,
  actorUserId,
}: UpdateQuoteRecordStateForBusinessInput) {
  const now = new Date();

  const result = await db.transaction(async (tx) => {
    const [existingQuote] = await tx
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
        status: quotes.status,
        validUntil: quotes.validUntil,
        archivedAt: quotes.archivedAt,
        deletedAt: quotes.deletedAt,
        sentAt: quotes.sentAt,
        businessId: businesses.id,
        title: quotes.title,
        customerName: quotes.customerName,
      })
      .from(quotes)
      .innerJoin(businesses, eq(quotes.businessId, businesses.id))
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)))
      .limit(1);

    if (!existingQuote || existingQuote.deletedAt) {
      return null;
    }

    const effectiveStatus = getStoredEffectiveQuoteStatus(
      existingQuote.status,
      existingQuote.validUntil,
    );

    let expiredInThisCall = false;

    if (existingQuote.status === "sent" && effectiveStatus === "expired") {
      const expiry = await expireQuoteRows(tx, [
        {
          id: existingQuote.id,
          businessId,
          inquiryId: existingQuote.inquiryId,
          quoteNumber: existingQuote.quoteNumber,
        },
      ]);
      expiredInThisCall = expiry.count > 0;
    }

    if (effectiveStatus === "voided") {
      return {
        changed: false,
        locked: false,
        inquiryId: existingQuote.inquiryId,
        quoteNumber: existingQuote.quoteNumber,
        status: effectiveStatus,
        expiredInThisCall,
      };
    }

    if (effectiveStatus !== "sent") {
      return {
        changed: false,
        locked: true,
        inquiryId: existingQuote.inquiryId,
        quoteNumber: existingQuote.quoteNumber,
        status: effectiveStatus,
        expiredInThisCall,
      } as const;
    }

    await tx
      .update(quotes)
      .set({
        status: "voided",
        voidedAt: now,
        voidedBy: actorUserId,
        acceptedAt: null,
        updatedAt: now,
      })
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)));

    await insertQuoteActivity(tx, {
      businessId,
      inquiryId: existingQuote.inquiryId,
      quoteId,
      actorUserId,
      type: "quote.voided",
      summary: `Quote ${existingQuote.quoteNumber} voided.`,
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
      },
      now,
    });

    await writeAuditLog(tx, {
      businessId: existingQuote.businessId,
      actorUserId,
      entityType: "quote",
      entityId: quoteId,
      action: "quote.voided",
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
        title: existingQuote.title,
        customerName: existingQuote.customerName,
      },
      createdAt: now,
    });

    await archiveQuoteDiscussionsForQuoteIds(tx, [quoteId], now);

    return {
      changed: true,
      locked: false,
      inquiryId: existingQuote.inquiryId,
      quoteNumber: existingQuote.quoteNumber,
      status: "voided" as const,
      expiredInThisCall,
    };
  });

  // A voided quote is terminal: stop the recurring follow-up series linked to it.
  if (result?.changed) {
    await terminateRecurringFollowUpsForRecords({
      businessId,
      records: [{ quoteId, newStatus: "voided" }],
    });
  } else if (result?.expiredInThisCall) {
    await terminateRecurringFollowUpsForRecords({
      businessId,
      records: [{ quoteId, newStatus: "expired" }],
    });
  }

  return result;
}
