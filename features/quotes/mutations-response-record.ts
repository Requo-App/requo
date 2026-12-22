/**
 * Acceptance recording for public quote responses: server-authoritative
 * snapshot build/hash and the nested-transaction acceptance insert with
 * concurrent-winner idempotency.
 *
 * Extracted from `mutations-response-public.ts`.
 */
import "server-only";

import { and, eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { newEntityId } from "@/lib/ids";
import {
  quoteAcceptances,
  quoteItems,
  quoteScopeBlocks,
  } from "@/lib/db/schema";
import { getLatestScheduleForQuote } from "@/features/payment-schedules/queries";
import {
  QUOTE_ACCEPTANCE_METHOD_TYPED_NAME,
  QUOTE_ACCEPTANCE_TEXT,
  QUOTE_ACCEPTANCE_TEXT_VERSION,
  buildAcceptanceSnapshot,
  hashAcceptanceSnapshot,
  validateSignerName,
} from "@/features/quotes/acceptance";
import { quoteAcceptanceValidationMessages } from "@/features/quotes/schemas";

import { isRetryableUniqueConflict } from "./mutations-shared";

import type { PublicQuoteResponseRow } from "./mutations-response-load";
import { writeAuditLog } from "@/features/audit/mutations";
import { insertBusinessNotification } from "@/features/notifications/mutations";
import { archiveQuoteDiscussionsForQuoteIds } from "@/features/quote-discussions/mutations";
import { truncateNotificationMessage, insertQuoteActivity } from "./mutations-shared";
import {
  maybeMoveInquiryToLost,
  maybeMoveInquiryToWon,
  onQuoteAccepted,
} from "./mutations-response-accept";

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type RecordQuoteAcceptanceOutcome =
  | { kind: "recorded"; acceptanceId: string; snapshotHash: string; validSignerName: string }
  | {
      kind: "winner";
      result: {
        updated: false;
        businessId: string;
        inquiryId: string | null;
        quoteId: string;
        businessSlug: string;
        quoteNumber: string;
        status: "accepted";
        signerName: string;
        acceptedAt: Date;
        version: number;
      };
    };

export async function recordQuoteAcceptance(args: {
  tx: DbTransaction;
  quote: PublicQuoteResponseRow;
  signerName: string | undefined;
  now: Date;
}): Promise<RecordQuoteAcceptanceOutcome> {
  const { tx, quote, signerName, now } = args;


  const signerNameForAcceptance = validateSignerName(signerName);
  if (!signerNameForAcceptance) {
    throw new Error(quoteAcceptanceValidationMessages.signerName);
  }
  const validSignerName = signerNameForAcceptance;

  /* Server-authoritative snapshot: never trust client totals. */
  const sourceItems = await tx
    .select({
      description: quoteItems.description,
      quantity: quoteItems.quantity,
      unitPriceInCents: quoteItems.unitPriceInCents,
      lineTotalInCents: quoteItems.lineTotalInCents,
      position: quoteItems.position,
    })
    .from(quoteItems)
    .where(eq(quoteItems.quoteId, quote.id));

  // Scope and the payment schedule are customer-visible contract terms:
  // fetch them inside the transaction so the snapshot (and its hash)
  // covers exactly what the acceptance text refers to.
  const [sourceScopeBlocks, sourceSchedule] = await Promise.all([
    tx
      .select({
        kind: quoteScopeBlocks.kind,
        content: quoteScopeBlocks.content,
      })
      .from(quoteScopeBlocks)
      .where(
        and(
          eq(quoteScopeBlocks.businessId, quote.businessId),
          eq(quoteScopeBlocks.quoteId, quote.id),
          eq(quoteScopeBlocks.state, "complete"),
        ),
      ),
    getLatestScheduleForQuote(tx, {
      businessId: quote.businessId,
      quoteId: quote.id,
    }),
  ]);

  const snapshot = buildAcceptanceSnapshot({
    quoteNumber: quote.quoteNumber,
    quoteVersion: quote.version,
    title: quote.title,
    businessName: quote.businessName,
    customerName: quote.customerName,
    customerEmail: quote.customerEmail,
    currency: quote.currency,
    notes: quote.notes,
    terms: quote.terms,
    validUntil: quote.validUntil,
    subtotalInCents: quote.subtotalInCents,
    discountInCents: quote.discountInCents,
    taxInCents: quote.taxInCents,
    taxLabel: quote.taxLabel,
    totalInCents: quote.totalInCents,
    items: sourceItems,
    scopeBlocks: sourceScopeBlocks,
    paymentSchedule: sourceSchedule
      ? {
          version: sourceSchedule.version,
          items: sourceSchedule.items.map((item) => ({
            label: item.label,
            category: item.category,
            amountCents: item.computedAmountCents,
            dueDate: item.dueDate,
            dueCondition: item.dueCondition,
          })),
        }
      : null,
  });
  const snapshotHash = hashAcceptanceSnapshot(snapshot);
  const acceptanceRowId = newEntityId();
  const acceptanceSnapshotHash = snapshotHash;

  try {
    // A nested transaction issues a SAVEPOINT, so a unique-violation
    // rolls back only the insert — the outer transaction stays alive and
    // the loser can read the winner's acceptance row.
    await tx.transaction(async (nested) => {
      await nested.insert(quoteAcceptances).values({
        id: acceptanceRowId,
        businessId: quote.businessId,
        quoteId: quote.id,
        quoteVersion: quote.version,
        signerName: signerNameForAcceptance,
        signerEmail: quote.customerEmail,
        acceptanceMethod: QUOTE_ACCEPTANCE_METHOD_TYPED_NAME,
        acceptanceText: QUOTE_ACCEPTANCE_TEXT,
        acceptanceTextVersion: QUOTE_ACCEPTANCE_TEXT_VERSION,
        snapshot,
        snapshotHash: acceptanceSnapshotHash,
        acceptedAt: now,
      });
    });
  } catch (error) {
    /* Concurrent accept won the race: return the winner idempotently. */
    if (isRetryableUniqueConflict(error)) {
      const [winner] = await tx
        .select({
          id: quoteAcceptances.id,
          signerName: quoteAcceptances.signerName,
          acceptedAt: quoteAcceptances.acceptedAt,
          quoteVersion: quoteAcceptances.quoteVersion,
        })
        .from(quoteAcceptances)
        .where(eq(quoteAcceptances.quoteId, quote.id))
        .limit(1);
      if (winner) {
        return { kind: "winner" as const, result: {
          updated: false,
          businessId: quote.businessId,
          inquiryId: quote.inquiryId,
          quoteId: quote.id,
          businessSlug: quote.businessSlug,
          quoteNumber: quote.quoteNumber,
          status: "accepted" as const,
          signerName: winner.signerName,
          acceptedAt: winner.acceptedAt,
          version: winner.quoteVersion,
        } };
      }
    }
    throw error;
  }

  return { kind: "recorded", acceptanceId: acceptanceRowId, snapshotHash, validSignerName };
}

/**
 * Post-transition side effects for a public quote response, in order:
 * inquiry transition (won on accept, lost on decline) + acceptance hooks
 * (accepted only), activity entry, audit log (accepted only), in-app
 * notification when enabled, and discussion archival. Runs inside the
 * response transaction (except follow-up auto-close, which the caller
 * runs after commit).
 */
export async function recordQuoteResponseSideEffects(args: {
  tx: DbTransaction;
  quote: PublicQuoteResponseRow;
  nextStatus: "accepted" | "rejected";
  message: string | undefined;
  validSignerName: string | null;
  acceptanceId: string | null;
  snapshotHash: string | null;
  now: Date;
}): Promise<void> {
  const { tx, quote, nextStatus, message, validSignerName, acceptanceId, snapshotHash, now } = args;

if (nextStatus === "accepted") {
    await maybeMoveInquiryToWon(
      tx,
      quote.businessId,
      quote.inquiryId,
      now,
    );

    await onQuoteAccepted(
      tx,
      quote.businessId,
      quote.id,
      quote.inquiryId,
      quote.quoteNumber,
      now,
    );
  } else {
    await maybeMoveInquiryToLost(tx, quote.businessId, quote.inquiryId, now);
  }

  await insertQuoteActivity(tx, {
    businessId: quote.businessId,
    inquiryId: quote.inquiryId,
    quoteId: quote.id,
    actorUserId: null,
    type:
      nextStatus === "accepted"
        ? "quote.customer_accepted"
        : "quote.customer_rejected",
    summary:
      nextStatus === "accepted"
        ? `Customer accepted quote ${quote.quoteNumber}.`
        : `Customer declined quote ${quote.quoteNumber}.`,
    metadata: {
      quoteNumber: quote.quoteNumber,
      response: nextStatus,
      customerMessage: message?.trim() || null,
      ...(nextStatus === "accepted"
        ? {
            signerName: validSignerName,
            quoteVersion: quote.version,
            acceptanceId,
            snapshotHash,
          }
        : null),
    },
    now,
  });

  if (nextStatus === "accepted") {
    await writeAuditLog(tx, {
      businessId: quote.businessId,
      actorUserId: null,
      actorName: validSignerName,
      entityType: "quote",
      entityId: quote.id,
      action: "quote.accepted",
      metadata: {
        quoteNumber: quote.quoteNumber,
        quoteVersion: quote.version,
        acceptanceId,
        signerName: validSignerName,
        snapshotHash,
      },
      createdAt: now,
    });
  }

  if (quote.notifyInAppOnQuoteResponse) {
    await insertBusinessNotification(tx, {
      businessId: quote.businessId,
      inquiryId: quote.inquiryId,
      quoteId: quote.id,
      type:
        nextStatus === "accepted"
          ? "quote_customer_accepted"
          : "quote_customer_rejected",
      title:
        nextStatus === "accepted"
          ? `${quote.customerName} accepted ${quote.quoteNumber}`
          : `${quote.customerName} declined ${quote.quoteNumber}`,
      summary: truncateNotificationMessage(message, 140) ?? quote.title,
      metadata: {
        customerEmail: quote.customerEmail,
        customerMessage: message?.trim() || null,
        customerName: quote.customerName,
        quoteNumber: quote.quoteNumber,
        response: nextStatus,
        title: quote.title,
        ...(nextStatus === "accepted"
          ? { signerName: validSignerName, quoteVersion: quote.version }
          : null),
      },
      now,
    });
  }

  await archiveQuoteDiscussionsForQuoteIds(tx, [quote.id], now);
}
