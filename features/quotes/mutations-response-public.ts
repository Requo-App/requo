/**
 * Public quote response by token: customer accept/reject/revision handling and acceptance snapshots.
 *
 * Extracted from `mutations-response.ts`.
 */
import "server-only";

import { and, eq } from "drizzle-orm";

import { autoCloseFollowUpsForQuote } from "@/features/follow-ups/mutations";
import { db } from "@/lib/db/client";
import {
  quotes,
  } from "@/lib/db/schema";
import {
  validateSignerName,
} from "@/features/quotes/acceptance";
import { quoteAcceptanceValidationMessages } from "@/features/quotes/schemas";
import {
  getTodayUtcDateString,
} from "@/features/quotes/utils";
import {
  tryResolveStoredQuotePublicToken,
} from "@/features/quotes/token-storage";

import { expireQuoteRows } from "./mutations-shared";
import { loadExistingAcceptance, loadPublicQuoteForResponse } from "./mutations-response-load";
import { recordQuoteAcceptance, recordQuoteResponseSideEffects } from "./mutations-response-record";

type RespondToPublicQuoteByTokenInput = {
  token: string;
  response: "accepted" | "rejected";
  message?: string;
  signerName?: string;
  confirmed?: boolean;
  expectedVersion: number;
};

export async function respondToPublicQuoteByToken({
  token,
  response,
  message,
  signerName,
  confirmed,
  expectedVersion,
}: RespondToPublicQuoteByTokenInput) {
  if (response === "accepted") {
    const validName = validateSignerName(signerName);
    if (!validName) {
      throw new Error(quoteAcceptanceValidationMessages.signerName);
    }
    if (confirmed !== true) {
      throw new Error(quoteAcceptanceValidationMessages.confirmation);
    }
  }
  const today = getTodayUtcDateString();
  const now = new Date();
  const nextStatus = response;

  const result = await db.transaction(async (tx) => {
    const existingQuote = await loadPublicQuoteForResponse(tx, token);

    if (!existingQuote) {
      return null;
    }

    if (
      response === "accepted" &&
      expectedVersion !== existingQuote.version
    ) {
      return {
        updated: false,
        businessId: existingQuote.businessId,
        inquiryId: existingQuote.inquiryId,
        quoteId: existingQuote.id,
        businessSlug: existingQuote.businessSlug,
        quoteNumber: existingQuote.quoteNumber,
        status: existingQuote.status,
        versionMismatch: true as const,
        version: existingQuote.version,
      };
    }

    const existingAcceptance = await loadExistingAcceptance(tx, existingQuote.id, existingQuote.version);

    if (existingQuote.status === "sent" && existingQuote.validUntil < today) {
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
        businessId: existingQuote.businessId,
        inquiryId: existingQuote.inquiryId,
        quoteId: existingQuote.id,
        businessSlug: existingQuote.businessSlug,
        quoteNumber: existingQuote.quoteNumber,
        status: "expired" as const,
      };
    }

    if (existingQuote.status !== "sent") {
      /* Idempotency: if the quote is already accepted, return gracefully. */
      if (existingQuote.status === "accepted") {
        return {
          updated: false,
          businessId: existingQuote.businessId,
          inquiryId: existingQuote.inquiryId,
          quoteId: existingQuote.id,
          businessSlug: existingQuote.businessSlug,
          quoteNumber: existingQuote.quoteNumber,
          status: "accepted" as const,
          signerName: existingAcceptance?.signerName ?? null,
          acceptedAt: existingAcceptance?.acceptedAt ?? null,
          version: existingAcceptance?.quoteVersion ?? existingQuote.version,
        };
      }

      return {
        updated: false,
        businessId: existingQuote.businessId,
        inquiryId: existingQuote.inquiryId,
        quoteId: existingQuote.id,
        businessSlug: existingQuote.businessSlug,
        quoteNumber: existingQuote.quoteNumber,
        status: existingQuote.status,
      };
    }

    /* Retry idempotency: acceptance already recorded for this version. */
    if (nextStatus === "accepted" && existingAcceptance) {
      return {
        updated: false,
        businessId: existingQuote.businessId,
        inquiryId: existingQuote.inquiryId,
        quoteId: existingQuote.id,
        businessSlug: existingQuote.businessSlug,
        quoteNumber: existingQuote.quoteNumber,
        status: "accepted" as const,
        signerName: existingAcceptance.signerName,
        acceptedAt: existingAcceptance.acceptedAt,
        version: existingAcceptance.quoteVersion,
      };
    }

    let acceptanceId: string | null = null;
    let snapshotHash: string | null = null;
    let validSignerName: string | null = null;

    if (nextStatus === "accepted") {
      const recorded = await recordQuoteAcceptance({
        tx,
        quote: existingQuote,
        signerName,
        now,
      });
      if (recorded.kind === "winner") {
        return recorded.result;
      }
      acceptanceId = recorded.acceptanceId;
      snapshotHash = recorded.snapshotHash;
      validSignerName = recorded.validSignerName;
    }

    // Conditional transition: only a quote that is still `sent` may change
    // state. Without the predicate a concurrent decline could overwrite an
    // accepted quote, leaving an acceptance record next to a rejected status.
    const transitioned = await tx
      .update(quotes)
      .set({
        status: nextStatus,
        sentAt: existingQuote.sentAt ?? now,
        acceptedAt: nextStatus === "accepted" ? now : null,
        customerRespondedAt: now,
        customerResponseMessage: message?.trim() || null,
        autoFollowUpStoppedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(quotes.id, existingQuote.id),
          eq(quotes.businessId, existingQuote.businessId),
          eq(quotes.status, "sent"),
        ),
      )
      .returning({ id: quotes.id });

    if (transitioned.length === 0) {
      // Lost the race: the quote already moved on. Report its current state.
      const [current] = await tx
        .select({ status: quotes.status })
        .from(quotes)
        .where(
          and(
            eq(quotes.id, existingQuote.id),
            eq(quotes.businessId, existingQuote.businessId),
          ),
        )
        .limit(1);

      return {
        updated: false,
        businessId: existingQuote.businessId,
        inquiryId: existingQuote.inquiryId,
        quoteId: existingQuote.id,
        businessSlug: existingQuote.businessSlug,
        quoteNumber: existingQuote.quoteNumber,
        status: current?.status ?? existingQuote.status,
      };
    }

    await recordQuoteResponseSideEffects({
      tx,
      quote: existingQuote,
      nextStatus,
      message,
      validSignerName,
      acceptanceId,
      snapshotHash,
      now,
    });

    return {
      updated: true,
      businessId: existingQuote.businessId,
      inquiryId: existingQuote.inquiryId,
      quoteId: existingQuote.id,
      businessSlug: existingQuote.businessSlug,
      businessPlan: existingQuote.businessPlan,
      businessName: existingQuote.businessName,
      customerName: existingQuote.customerName,
      customerEmail: existingQuote.customerEmail,
      customerResponseMessage: message?.trim() || null,
      notifyOnQuoteResponse: existingQuote.notifyOnQuoteResponse,
      notifyPushOnQuoteResponse: existingQuote.notifyPushOnQuoteResponse,
      publicToken: tryResolveStoredQuotePublicToken(existingQuote),
      quoteNumber: existingQuote.quoteNumber,
      status: nextStatus,
      title: existingQuote.title,
      totalInCents: existingQuote.totalInCents,
      updatedAt: now,
      signerName: nextStatus === "accepted" ? validSignerName : null,
      acceptanceId,
      version: existingQuote.version,
      acceptedAt: nextStatus === "accepted" ? now : null,
    };
  });

  // Auto-close pending follow-ups for this quote when the customer responds.
  // Runs AFTER the response transaction commits, in its own transaction: if
  // auto-close fails, the quote response should still succeed. Running it
  // inside the outer transaction deadlocks — its follow-up row locks
  // conflict with the outer transaction's pending follow-up updates.
  if (result?.updated) {
    try {
      await autoCloseFollowUpsForQuote({
        businessId: result.businessId,
        quoteId: result.quoteId,
        reason: result.status === "accepted" ? "quote_accepted" : "quote_rejected",
      });
    } catch (error) {
      console.error(
        "[respondToPublicQuoteByToken] Failed to auto-close follow-ups",
        error,
      );
    }
  }

  return result;
}
