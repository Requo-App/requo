/**
 * Quote revisions: customer revision requests by token and version archival for revise flows.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { asc } from "drizzle-orm";

import { quoteRevisionRequests, quoteVersions } from "@/lib/db/schema/quotes";

import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { newEntityId } from "@/lib/ids";
import {
  quoteItems,
  quotes,
  businesses,
  } from "@/lib/db/schema";
import {
  getTodayUtcDateString,
} from "@/features/quotes/utils";
import { insertBusinessNotification } from "@/features/notifications/mutations";
import {
  getQuotePublicTokenLookupCondition,
} from "@/features/quotes/token-storage";

import { truncateNotificationMessage, insertQuoteActivity, expireQuoteRows } from "./mutations-shared";

type RequestQuoteRevisionByTokenInput = {
  token: string;
  message?: string;
  itemComments?: Array<{
    itemId: string;
    itemDescription: string;
    comment: string;
  }>;
};

export async function requestQuoteRevisionByToken({
  token,
  message,
  itemComments = [],
}: RequestQuoteRevisionByTokenInput) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingQuote] = await tx
      .select({
        id: quotes.id,
        businessId: quotes.businessId,
        businessSlug: businesses.slug,
        quoteNumber: quotes.quoteNumber,
        status: quotes.status,
        version: quotes.version,
        validUntil: quotes.validUntil,
        customerName: quotes.customerName,
        inquiryId: quotes.inquiryId,
        deletedAt: quotes.deletedAt,
        businessPlan: businesses.plan,
        notifyOnQuoteResponse: businesses.notifyOnQuoteResponse,
        notifyInAppOnQuoteResponse: businesses.notifyInAppOnQuoteResponse,
        notifyPushOnQuoteResponse: businesses.notifyPushOnQuoteResponse,
      })
      .from(quotes)
      .innerJoin(businesses, eq(quotes.businessId, businesses.id))
      .where(
        and(
          getQuotePublicTokenLookupCondition(token),
          isNull(quotes.deletedAt),
          isNull(quotes.archivedAt),
          isNull(businesses.deletedAt),
          isNull(businesses.archivedAt),
        ),
      )
      .limit(1)
      .for("update", { of: quotes });

    if (!existingQuote) {
      return null;
    }

    // An expired quote cannot be revived. Mirror the accept path: expire it
    // first, then refuse.
    if (existingQuote.status === "sent" && existingQuote.validUntil < getTodayUtcDateString()) {
      await expireQuoteRows(tx, [
        {
          id: existingQuote.id,
          businessId: existingQuote.businessId,
          inquiryId: existingQuote.inquiryId,
          quoteNumber: existingQuote.quoteNumber,
        },
      ]);

      return {
        updated: false,
        status: "expired" as const,
        quoteNumber: existingQuote.quoteNumber,
        businessId: existingQuote.businessId,
        businessSlug: existingQuote.businessSlug,
        quoteId: existingQuote.id,
        inquiryId: existingQuote.inquiryId,
        customerName: existingQuote.customerName,
        businessPlan: existingQuote.businessPlan,
        notifyPushOnQuoteResponse: existingQuote.notifyPushOnQuoteResponse,
      };
    }

    // Only allow revision requests on sent or revision_requested quotes
    if (existingQuote.status !== "sent" && existingQuote.status !== "revision_requested") {
      return {
        updated: false,
        status: existingQuote.status,
        quoteNumber: existingQuote.quoteNumber,
        businessId: existingQuote.businessId,
        businessSlug: existingQuote.businessSlug,
        quoteId: existingQuote.id,
        inquiryId: existingQuote.inquiryId,
        customerName: existingQuote.customerName,
        businessPlan: existingQuote.businessPlan,
        notifyPushOnQuoteResponse: existingQuote.notifyPushOnQuoteResponse,
      };
    }

    // Idempotency: a duplicate submit must not create a second pending
    // request (and a second owner notification) for the same version.
    const [pendingRevision] = await tx
      .select({ id: quoteRevisionRequests.id })
      .from(quoteRevisionRequests)
      .where(
        and(
          eq(quoteRevisionRequests.quoteId, existingQuote.id),
          eq(quoteRevisionRequests.version, existingQuote.version),
          eq(quoteRevisionRequests.status, "pending"),
        ),
      )
      .limit(1);

    if (pendingRevision) {
      return {
        updated: false,
        status: "revision_requested" as const,
        quoteNumber: existingQuote.quoteNumber,
        businessId: existingQuote.businessId,
        businessSlug: existingQuote.businessSlug,
        quoteId: existingQuote.id,
        inquiryId: existingQuote.inquiryId,
        customerName: existingQuote.customerName,
        businessPlan: existingQuote.businessPlan,
        notifyPushOnQuoteResponse: existingQuote.notifyPushOnQuoteResponse,
      };
    }

    // Create the revision request
    const revisionId = newEntityId();
    await tx.insert(quoteRevisionRequests).values({
      id: revisionId,
      businessId: existingQuote.businessId,
      quoteId: existingQuote.id,
      version: existingQuote.version,
      message: message?.trim() || null,
      itemComments: itemComments.length > 0 ? itemComments : [],
      status: "pending",
      createdAt: now,
    });

    // Update quote status to revision_requested
    await tx
      .update(quotes)
      .set({
        status: "revision_requested",
        updatedAt: now,
      })
      .where(
        and(
          eq(quotes.id, existingQuote.id),
          eq(quotes.businessId, existingQuote.businessId),
          inArray(quotes.status, ["sent", "revision_requested"]),
        ),
      );

    // Log activity
    await insertQuoteActivity(tx, {
      businessId: existingQuote.businessId,
      inquiryId: existingQuote.inquiryId,
      quoteId: existingQuote.id,
      actorUserId: null,
      type: "quote.revision_requested",
      summary: `${existingQuote.customerName} requested changes to quote ${existingQuote.quoteNumber}.`,
      metadata: {
        version: existingQuote.version,
        hasMessage: Boolean(message?.trim()),
        itemCommentCount: itemComments.length,
      },
      now,
    });

    // Create in-app notification
    if (existingQuote.notifyInAppOnQuoteResponse) {
      await insertBusinessNotification(tx, {
        businessId: existingQuote.businessId,
        quoteId: existingQuote.id,
        type: "quote_revision_requested",
        title: "Revision requested",
        summary: `${existingQuote.customerName} requested changes to ${existingQuote.quoteNumber}.`,
        metadata: {
          quoteNumber: existingQuote.quoteNumber,
          customerName: existingQuote.customerName,
          message: truncateNotificationMessage(message),
        },
        now,
      });
    }

    return {
      updated: true,
      status: "revision_requested" as const,
      quoteNumber: existingQuote.quoteNumber,
      businessId: existingQuote.businessId,
      businessSlug: existingQuote.businessSlug,
      quoteId: existingQuote.id,
      inquiryId: existingQuote.inquiryId,
      customerName: existingQuote.customerName,
      businessPlan: existingQuote.businessPlan,
      notifyPushOnQuoteResponse: existingQuote.notifyPushOnQuoteResponse,
    };
  });
}

/**
 * Archives the current quote state as a version snapshot, bumps the version,
 * and resets the status to draft so the owner can edit and re-send.
 */
type ArchiveQuoteVersionAndReviseInput = {
  businessId: string;
  quoteId: string;
  actorUserId: string;
};

export async function archiveQuoteVersionAndRevise({
  businessId,
  quoteId,
  actorUserId,
}: ArchiveQuoteVersionAndReviseInput) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingQuote] = await tx
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
        version: quotes.version,
        status: quotes.status,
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
        archivedAt: quotes.archivedAt,
        deletedAt: quotes.deletedAt,
      })
      .from(quotes)
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)))
      .limit(1);

    if (!existingQuote || existingQuote.deletedAt || existingQuote.archivedAt) {
      return null;
    }

    // Only revision_requested or sent quotes can be revised
    if (existingQuote.status !== "revision_requested" && existingQuote.status !== "sent") {
      return {
        revised: false,
        locked: true,
        status: existingQuote.status,
      } as const;
    }

    // Get current items to archive
    const currentItems = await tx
      .select({
        id: quoteItems.id,
        description: quoteItems.description,
        quantity: quoteItems.quantity,
        unitPriceInCents: quoteItems.unitPriceInCents,
        lineTotalInCents: quoteItems.lineTotalInCents,
        position: quoteItems.position,
      })
      .from(quoteItems)
      .where(and(eq(quoteItems.quoteId, quoteId), eq(quoteItems.businessId, businessId)))
      .orderBy(asc(quoteItems.position));

    // Archive current version
    const { listScopeBlocksForQuote } = await import("@/features/scope-blocks/queries");
    const versionBlocks = await listScopeBlocksForQuote({ businessId, quoteId });

    await tx.insert(quoteVersions).values({
      id: newEntityId(),
      businessId,
      quoteId,
      version: existingQuote.version,
      title: existingQuote.title,
      customerName: existingQuote.customerName,
      customerEmail: existingQuote.customerEmail,
      customerContactMethod: existingQuote.customerContactMethod,
      customerContactHandle: existingQuote.customerContactHandle,
      currency: existingQuote.currency,
      notes: existingQuote.notes,
      terms: existingQuote.terms,
      subtotalInCents: existingQuote.subtotalInCents,
      discountInCents: existingQuote.discountInCents,
      taxInCents: existingQuote.taxInCents,
      taxLabel: existingQuote.taxLabel,
      totalInCents: existingQuote.totalInCents,
      validUntil: existingQuote.validUntil,
      items: currentItems,
      scopeBlocks: versionBlocks.map((block) => ({
        id: block.id,
        kind: block.kind,
        position: block.position,
        content: block.content,
        required: block.required,
        state: block.state,
      })),
      createdAt: now,
      archivedAt: now,
    });

    // Resolve any pending revision requests
    await tx
      .update(quoteRevisionRequests)
      .set({ status: "resolved", resolvedAt: now })
      .where(
        and(
          eq(quoteRevisionRequests.businessId, businessId),
          eq(quoteRevisionRequests.quoteId, quoteId),
          eq(quoteRevisionRequests.status, "pending"),
        ),
      );

    // Bump version and reset to draft
    const nextVersion = existingQuote.version + 1;
    await tx
      .update(quotes)
      .set({
        version: nextVersion,
        status: "draft",
        sentAt: null,
        acceptedAt: null,
        customerRespondedAt: null,
        customerResponseMessage: null,
        publicViewedAt: null,
        // The customer has not seen this version yet, so the follow-up
        // sequence starts fresh when the new version is sent.
        autoFollowUpStoppedAt: null,
        autoFollowUpLastSentAt: null,
        updatedAt: now,
      })
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)));

    await insertQuoteActivity(tx, {
      businessId,
      inquiryId: existingQuote.inquiryId,
      quoteId,
      actorUserId,
      type: "quote.revised",
      summary: `Quote ${existingQuote.quoteNumber} moved to v${nextVersion} for revision.`,
      metadata: {
        previousVersion: existingQuote.version,
        newVersion: nextVersion,
      },
      now,
    });

    return {
      revised: true,
      locked: false,
      status: "draft" as const,
      previousVersion: existingQuote.version,
      newVersion: nextVersion,
      inquiryId: existingQuote.inquiryId,
      quoteNumber: existingQuote.quoteNumber,
    };
  });
}
