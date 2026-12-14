/** AI-pricing uncertainty acknowledgement mutation. */
/**
 * Quote sending: send gates, mark-sent, uncertainty acknowledgment, send-event logging, public-view recording.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq } from "drizzle-orm";

import { writeAuditLog } from "@/features/audit/mutations";
import { db } from "@/lib/db/client";
import {
  quotes,
  businesses,
  } from "@/lib/db/schema";

import { insertQuoteActivity } from "./mutations-shared";

type AcknowledgeQuoteUncertaintyForBusinessInput = {
  businessId: string;
  quoteId: string;
  actorUserId: string;
};

/**
 * Records the owner's explicit acknowledgement that AI-suggested pricing was
 * reviewed and accepted. Required before a `needs_confirmation` quote can be
 * sent. Idempotent; auditing the acknowledgement is part of the write.
 */
export async function acknowledgeQuoteUncertaintyForBusiness({
  businessId,
  quoteId,
  actorUserId,
}: AcknowledgeQuoteUncertaintyForBusinessInput) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingQuote] = await tx
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
        status: quotes.status,
        aiReadiness: quotes.aiReadiness,
        aiAcknowledgedAt: quotes.aiAcknowledgedAt,
        deletedAt: quotes.deletedAt,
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

    if (existingQuote.status !== "draft") {
      return {
        updated: false,
        locked: true,
        status: existingQuote.status,
      } as const;
    }

    if (existingQuote.aiReadiness !== "needs_confirmation") {
      return {
        updated: false,
        locked: false,
        status: existingQuote.status,
      } as const;
    }

    if (existingQuote.aiAcknowledgedAt) {
      return {
        updated: false,
        locked: false,
        status: existingQuote.status,
      } as const;
    }

    await tx
      .update(quotes)
      .set({
        aiAcknowledgedAt: now,
        aiAcknowledgedBy: actorUserId,
        updatedAt: now,
      })
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)));

    await insertQuoteActivity(tx, {
      businessId,
      inquiryId: existingQuote.inquiryId,
      quoteId,
      actorUserId,
      type: "quote.ai_pricing_acknowledged",
      summary: `AI-generated pricing for quote ${existingQuote.quoteNumber} reviewed and confirmed by owner.`,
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
      action: "quote.ai_pricing_acknowledged",
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
        title: existingQuote.title,
        customerName: existingQuote.customerName,
      },
      createdAt: now,
    });

    return {
      updated: true,
      locked: false,
      status: existingQuote.status,
    } as const;
  });
}
