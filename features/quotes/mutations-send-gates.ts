/** Quote send gates: inquiry progression on send, blocker collection and evaluation. */
/**
 * Quote sending: send gates, mark-sent, uncertainty acknowledgment, send-event logging, public-view recording.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  inquiries,
  } from "@/lib/db/schema";
import {
  getTodayUtcDateString,
} from "@/features/quotes/utils";

import { insertQuoteActivity } from "./mutations-shared";

export async function maybeMoveInquiryToQuoted(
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
