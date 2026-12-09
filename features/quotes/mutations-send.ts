/**
 * Quote sending: send gates, mark-sent, uncertainty acknowledgment, send-event logging, public-view recording.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, inArray, isNull } from "drizzle-orm";

import { writeAuditLog } from "@/features/audit/mutations";
import { notifyOwnerQuoteViewed } from "@/features/quotes/defaults";
import { db } from "@/lib/db/client";
import {
  inquiries,
  quotes,
  businesses,
  } from "@/lib/db/schema";
import type { QuoteDeliveryMethod } from "@/features/quotes/types";
import {
  getTodayUtcDateString,
} from "@/features/quotes/utils";
import {
  tryResolveStoredQuotePublicToken,
} from "@/features/quotes/token-storage";

import { insertQuoteActivity } from "./mutations-shared";

async function maybeMoveInquiryToQuoted(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  businessId: string,
  inquiryId: string | null,
  now: Date,
) {
  if (!inquiryId) {
    return false;
  }

  const [updatedInquiry] = await tx
    .update(inquiries)
    .set({
      status: "quoted",
      updatedAt: now,
    })
    .where(
      and(
        eq(inquiries.id, inquiryId),
        eq(inquiries.businessId, businessId),
        inArray(inquiries.status, ["new", "waiting"]),
        isNull(inquiries.archivedAt),
      ),
    )
    .returning({ id: inquiries.id });

  return Boolean(updatedInquiry);
}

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
export async function collectQuoteSendGates({
  businessId,
  quoteId,
  inquiryId,
  quoteTotalCents,
  validUntil,
}: {
  businessId: string;
  quoteId: string;
  inquiryId: string | null;
  quoteTotalCents: number;
  validUntil?: string;
}) {
  const { evaluateScopeSendGate } = await import("@/features/scope-blocks/queries");
  const { evaluateIntakeReadiness } = await import("@/features/businesses/intake-bindings");
  const { getEditableScheduleForQuote } = await import("@/features/payment-schedules/queries");

  const [scopeGate, readiness] = await Promise.all([
    evaluateScopeSendGate({ businessId, quoteId }),
    evaluateIntakeReadiness({ businessId, inquiryId }),
  ]);

  const blockers = [
    ...scopeGate.blocking.map((blocker) => blocker.reason),
    ...readiness.blockedReasons,
  ];

  // A quote whose validity date has already passed would be expired the
  // moment the customer opens it, so it must not be sent.
  if (validUntil && validUntil < getTodayUtcDateString()) {
    blockers.push("Update the validity date before sending this quote.");
  }

  const editableSchedule = await getEditableScheduleForQuote({ businessId, quoteId });

  if (editableSchedule && editableSchedule.quoteTotalCents !== quoteTotalCents) {
    blockers.push(
      "The payment schedule no longer matches the quote total. Re-save it before sending.",
    );
  }

  return { blockers };
}

/**
 * Evaluates the send gates and records the blocked attempt in the activity
 * log. Call this before any customer-facing delivery.
 */
export async function evaluateQuoteSendGates({
  businessId,
  quoteId,
  actorUserId,
  inquiryId,
  quoteNumber,
  quoteTotalCents,
  validUntil,
}: {
  businessId: string;
  quoteId: string;
  actorUserId: string;
  inquiryId: string | null;
  quoteNumber: string;
  quoteTotalCents: number;
  validUntil?: string;
}) {
  const { blockers } = await collectQuoteSendGates({
    businessId,
    quoteId,
    inquiryId,
    quoteTotalCents,
    validUntil,
  });

  if (blockers.length > 0) {
    await db.transaction(async (tx) => {
      await insertQuoteActivity(tx, {
        businessId,
        inquiryId,
        quoteId,
        actorUserId,
        type: "quote.send_blocked",
        summary: `Quote ${quoteNumber} send blocked: ${blockers[0]}.`,
        metadata: { quoteNumber, blockers: blockers.slice(0, 5) },
        now: new Date(),
      });
    });
  }

  return { blocked: blockers.length > 0, blockers };
}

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

type LogQuoteSendEventInput = {
  businessId: string;
  quoteId: string;
  inquiryId: string | null;
  actorUserId: string;
  eventType: string;
  channel?: string;
};

const sendEventSummaries: Record<string, string> = {
  copied_link: "Quote link copied",
  copied_message: "Quote message copied",
  opened_email_app: "Email compose opened",
  copied_followup: "Follow-up message copied",
};

export async function logQuoteSendEvent({
  businessId,
  quoteId,
  inquiryId,
  actorUserId,
  eventType,
  channel,
}: LogQuoteSendEventInput) {
  const now = new Date();
  const channelLabel = channel ? ` via ${channel}` : "";
  const baseSummary =
    sendEventSummaries[eventType] ?? "Quote send action recorded";
  const summary = `${baseSummary}${channelLabel}.`;

  await db.transaction(async (tx) => {
    await insertQuoteActivity(tx, {
      businessId,
      inquiryId,
      quoteId,
      actorUserId,
      type: `quote.send.${eventType}`,
      summary,
      metadata: {
        eventType,
        ...(channel ? { channel } : {}),
      },
      now,
    });
  });
}

export async function recordQuotePublicViewAt(quoteId: string, businessId?: string) {
  const now = new Date();

  await db
    .update(quotes)
    .set({
      publicViewedAt: now,
      autoFollowUpStoppedAt: now,
    })
    .where(
      and(
        eq(quotes.id, quoteId),
        ...(businessId ? [eq(quotes.businessId, businessId)] : []),
        isNull(quotes.deletedAt),
        inArray(quotes.status, ["sent", "revision_requested", "accepted", "rejected", "expired", "voided"]),
      ),
    );

  // Notify the owner that the quote was viewed (always-on workflow default)
  if (businessId) {
    void notifyOwnerQuoteViewed(quoteId, businessId, now).catch((error) => {
      console.error("[quote.viewed] Failed to notify owner.", error);
    });
  }

  return now;
}
