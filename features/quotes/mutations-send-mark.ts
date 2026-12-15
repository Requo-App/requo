/** Mark-quote-sent mutation: status transition, activity, inquiry progression. */
/**
 * Quote sending: send gates, mark-sent, uncertainty acknowledgment, send-event logging, public-view recording.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, isNull } from "drizzle-orm";

import { writeAuditLog } from "@/features/audit/mutations";
import { db } from "@/lib/db/client";
import {
  quotes,
  businesses,
  } from "@/lib/db/schema";
import type { QuoteDeliveryMethod } from "@/features/quotes/types";
import {
  tryResolveStoredQuotePublicToken,
} from "@/features/quotes/token-storage";

import { insertQuoteActivity } from "./mutations-shared";
import {
  collectQuoteSendGates,
  maybeMoveInquiryToQuoted,
} from "./mutations-send-gates";

type MarkQuoteSentForBusinessInput = {
  businessId: string;
  quoteId: string;
  actorUserId: string;
  sendMethod?: QuoteDeliveryMethod;
};

/**
 * Collects the pack-aware send gates for a quote.
 *
 * The gates are the product's own readiness rules: incomplete required scope
 * blocks, critical intake gaps, and a payment schedule whose total no
 * longer matches the draft. Callers MUST run this before emailing a customer
 * — the customer must never receive a quote the server considers unsendable.
 *
 * Read-only, so it is safe to call from inside an open transaction.
 */

export async function markQuoteSentForBusiness({
  businessId,
  quoteId,
  actorUserId,
  sendMethod = "requo",
}: MarkQuoteSentForBusinessInput) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingQuote] = await tx
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
        publicToken: quotes.publicToken,
        status: quotes.status,
        archivedAt: quotes.archivedAt,
        deletedAt: quotes.deletedAt,
        businessId: businesses.id,
        title: quotes.title,
        customerName: quotes.customerName,
        totalInCents: quotes.totalInCents,
        validUntil: quotes.validUntil,
      })
      .from(quotes)
      .innerJoin(businesses, eq(quotes.businessId, businesses.id))
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)))
      .limit(1);

    if (!existingQuote || existingQuote.deletedAt) {
      return null;
    }

    if (existingQuote.archivedAt || existingQuote.status !== "draft") {
      return {
        changed: false,
        status: existingQuote.status,
        quoteNumber: existingQuote.quoteNumber,
        inquiryId: existingQuote.inquiryId,
        publicToken: tryResolveStoredQuotePublicToken(existingQuote),
      };
    }

    // Pack-aware send gates (verticalization P3/P4/P5): incomplete required
    // scope blocks hard-block; critical intake gaps block; a schedule whose
    // totals no longer match the draft blocks re-send until re-saved
    // (stale gate — no silent mutation of reviewed commercial meaning).
    const { blockers } = await collectQuoteSendGates({
      businessId,
      quoteId,
      inquiryId: existingQuote.inquiryId,
      quoteTotalCents: existingQuote.totalInCents,
      validUntil: existingQuote.validUntil,
    });

    if (blockers.length > 0) {
      await insertQuoteActivity(tx, {
        businessId,
        inquiryId: existingQuote.inquiryId,
        quoteId,
        actorUserId,
        type: "quote.send_blocked",
        summary: `Quote ${existingQuote.quoteNumber} send blocked: ${blockers[0]}.`,
        metadata: { quoteNumber: existingQuote.quoteNumber, blockers: blockers.slice(0, 5) },
        now,
      });

      return {
        changed: false,
        blocked: true as const,
        blockers,
        status: existingQuote.status,
        quoteNumber: existingQuote.quoteNumber,
        inquiryId: existingQuote.inquiryId,
        publicToken: tryResolveStoredQuotePublicToken(existingQuote),
      };
    }

    const [updatedQuote] = await tx
      .update(quotes)
      .set({
        status: "sent",
        sentAt: now,
        acceptedAt: null,
        publicViewedAt: null,
        customerRespondedAt: null,
        customerResponseMessage: null,
        // The follow-up delay is measured from this send, not from the
        // previous version's send.
        autoFollowUpLastSentAt: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(quotes.id, quoteId),
          eq(quotes.businessId, businessId),
          eq(quotes.status, "draft"),
          isNull(quotes.archivedAt),
          isNull(quotes.deletedAt),
        ),
      )
      .returning({ id: quotes.id });

    if (!updatedQuote) {
      return {
        changed: false,
        status: existingQuote.status,
        quoteNumber: existingQuote.quoteNumber,
        inquiryId: existingQuote.inquiryId,
        publicToken: tryResolveStoredQuotePublicToken(existingQuote),
      };
    }

    await maybeMoveInquiryToQuoted(tx, businessId, existingQuote.inquiryId, now);

    await insertQuoteActivity(tx, {
      businessId,
      inquiryId: existingQuote.inquiryId,
      quoteId,
      actorUserId,
      type: "quote.sent",
      summary:
        sendMethod === "manual"
          ? `Quote ${existingQuote.quoteNumber} marked as sent after manual delivery.`
          : `Quote ${existingQuote.quoteNumber} sent with Requo email.`,
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
        sendMethod,
      },
      now,
    });

    await writeAuditLog(tx, {
      businessId: existingQuote.businessId,
      actorUserId,
      entityType: "quote",
      entityId: quoteId,
      action: "quote.sent",
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
        title: existingQuote.title,
        customerName: existingQuote.customerName,
        sendMethod,
      },
      createdAt: now,
    });

    return {
      changed: true,
      status: "sent" as const,
      quoteNumber: existingQuote.quoteNumber,
      inquiryId: existingQuote.inquiryId,
      publicToken: tryResolveStoredQuotePublicToken(existingQuote),
    };
  });
}
