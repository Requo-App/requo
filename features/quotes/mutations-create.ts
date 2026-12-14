/**
 * Quote creation and editor updates: numbering, totals, AI missing-info resolution.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, sql } from "drizzle-orm";

import { writeAuditLog } from "@/features/audit/mutations";
import { db } from "@/lib/db/client";
import { newEntityId } from "@/lib/ids";
import {
  inquiries,
  quoteItems,
  quotes,
  businesses,
  } from "@/lib/db/schema";
import type { QuoteEditorInput } from "@/features/quotes/schemas";
import {
  computeQuoteAiReadiness,
} from "@/features/quotes/utils";
import {
  createStoredQuotePublicToken,
} from "@/features/quotes/token-storage";

import { resolveQuoteAiMissingInfo, calculateQuoteTotals, isRetryableUniqueConflict, insertQuoteActivity } from "./mutations-shared";

function getNextQuoteNumberFromSequence(sequence: number | null | undefined) {
  const safeSequence =
    typeof sequence === "number" && Number.isFinite(sequence) && sequence > 0
      ? Math.trunc(sequence)
      : 0;

  return `Q-${String(safeSequence + 1).padStart(4, "0")}`;
}

type CreateQuoteForBusinessInput = {
  businessId: string;
  actorUserId: string;
  currency: string;
  inquiryId?: string | null;
  quote: QuoteEditorInput;
};

export async function createQuoteForBusiness({
  businessId,
  actorUserId,
  currency,
  inquiryId = null,
  quote,
}: CreateQuoteForBusinessInput) {
  const quoteId = newEntityId();
  const totals = calculateQuoteTotals(quote);
  const resolvedMissingInfo = resolveQuoteAiMissingInfo(quote);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const created = await db.transaction(async (tx) => {
        const [business] = await tx
          .select({
            businessId: businesses.id,
          })
          .from(businesses)
          .where(eq(businesses.id, businessId))
          .limit(1);

        if (!business) {
          return null;
        }

        if (inquiryId) {
          const [inquiry] = await tx
            .select({ id: inquiries.id })
            .from(inquiries)
            .where(
              and(
                eq(inquiries.id, inquiryId),
                eq(inquiries.businessId, businessId),
              ),
            )
            .limit(1);

          if (!inquiry) {
            return null;
          }
        }

        const [latestQuote] = await tx
          .select({
            latestSequence: sql<number>`coalesce(max((nullif(substring(${quotes.quoteNumber} from '[0-9]+$'), ''))::integer), 0)`,
          })
          .from(quotes)
          .where(eq(quotes.businessId, businessId))
          .limit(1);
        const quoteNumber = getNextQuoteNumberFromSequence(
          latestQuote?.latestSequence,
        );
        const storedPublicToken = createStoredQuotePublicToken();
        const now = new Date();

        await tx.insert(quotes).values({
          id: quoteId,
          businessId,
          inquiryId,
          status: "draft",
          quoteNumber,
          publicToken: storedPublicToken.publicToken,
          publicTokenHash: storedPublicToken.publicTokenHash,
          title: quote.title,
          customerName: quote.customerName,
          customerEmail: quote.customerContactMethod === "email" ? quote.customerContactHandle : quote.customerEmail ?? null,
          customerContactMethod: quote.customerContactMethod,
          customerContactHandle: quote.customerContactHandle,
          currency,
          notes: quote.notes ?? null,
          terms: quote.terms ?? null,
          subtotalInCents: totals.subtotalInCents,
          discountInCents: totals.discountInCents,
          taxInCents: totals.taxInCents,
          taxLabel: quote.taxLabel?.trim() || null,
          totalInCents: totals.totalInCents,
          validUntil: quote.validUntil,
          aiReadiness: computeQuoteAiReadiness({
            items: totals.items,
            missingInfo: resolvedMissingInfo,
          }),
          aiMissingInfo: resolvedMissingInfo,
          aiGenerationId: quote.aiGenerationId?.trim() || null,
          createdAt: now,
          updatedAt: now,
        });

        await tx.insert(quoteItems).values(
          totals.items.map((item) => ({
            id: item.id,
            businessId,
            quoteId,
            description: item.description,
            quantity: item.quantity,
            unitPriceInCents: item.unitPriceInCents,
            lineTotalInCents: item.lineTotalInCents,
            position: item.position,
            aiProductStatus: item.aiProductStatus,
            aiProductLibraryEntryId: item.aiProductLibraryEntryId,
            aiProductLibraryItemId: item.aiProductLibraryItemId,
            aiEvidence: item.aiEvidence,
            createdAt: now,
            updatedAt: now,
          })),
        );

        await insertQuoteActivity(tx, {
          businessId,
          inquiryId,
          quoteId,
          actorUserId,
          type: "quote.created",
          summary: `Draft quote ${quoteNumber} created.`,
          metadata: {
            quoteNumber,
          },
          now,
        });

        await writeAuditLog(tx, {
          businessId,
          actorUserId,
          entityType: "quote",
          entityId: quoteId,
          action: "quote.created",
          metadata: {
            quoteNumber,
            title: quote.title,
            customerName: quote.customerName,
          },
          createdAt: now,
        });

        return {
          id: quoteId,
          quoteNumber,
        };
      });

      if (created) {
        // No automation event on quote creation; workflow defaults are
        // evaluated at send time (auto follow-ups) and qualification time.
        return created;
      }

      // Transaction returned null when the business or linked inquiry was
      // not found (or belongs to a different business). No point retrying.
      return null;
    } catch (error) {
      if (attempt < 4 && isRetryableUniqueConflict(error)) {
        continue;
      }

      throw error;
    }
  }

  throw new Error("Failed to allocate a unique quote number.");
}

type UpdateQuoteForBusinessInput = {
  businessId: string;
  quoteId: string;
  actorUserId: string;
  quote: QuoteEditorInput;
};

export async function updateQuoteForBusiness({
  businessId,
  quoteId,
  actorUserId,
  quote,
}: UpdateQuoteForBusinessInput) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingQuote] = await tx
      .select({
        id: quotes.id,
        inquiryId: quotes.inquiryId,
        status: quotes.status,
        quoteNumber: quotes.quoteNumber,
        currency: quotes.currency,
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

    if (
      existingQuote.deletedAt ||
      existingQuote.archivedAt ||
      existingQuote.status !== "draft"
    ) {
      return {
        updated: false,
        locked: true,
        status: existingQuote.status,
      } as const;
    }

    const existingItemRows = await tx
      .select({ id: quoteItems.id })
      .from(quoteItems)
      .where(
        and(eq(quoteItems.quoteId, quoteId), eq(quoteItems.businessId, businessId)),
      );
    const totals = calculateQuoteTotals(
      quote,
      new Set(existingItemRows.map((row) => row.id)),
    );
    const resolvedMissingInfo = resolveQuoteAiMissingInfo(quote);

    await tx
      .update(quotes)
      .set({
        title: quote.title,
        customerName: quote.customerName,
        customerEmail: quote.customerContactMethod === "email" ? quote.customerContactHandle : quote.customerEmail ?? null,
        customerContactMethod: quote.customerContactMethod,
        customerContactHandle: quote.customerContactHandle,
        notes: quote.notes ?? null,
        terms: quote.terms ?? null,
        subtotalInCents: totals.subtotalInCents,
        discountInCents: totals.discountInCents,
        taxInCents: totals.taxInCents,
        taxLabel: quote.taxLabel?.trim() || null,
        totalInCents: totals.totalInCents,
        validUntil: quote.validUntil,
        aiReadiness: computeQuoteAiReadiness({
          items: totals.items,
          missingInfo: resolvedMissingInfo,
        }),
        aiMissingInfo: resolvedMissingInfo,
        aiGenerationId: quote.aiGenerationId?.trim() || null,
        updatedAt: now,
      })
      .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)));

    await tx
      .delete(quoteItems)
      .where(and(eq(quoteItems.quoteId, quoteId), eq(quoteItems.businessId, businessId)));

    await tx.insert(quoteItems).values(
      totals.items.map((item) => ({
        id: item.id,
        businessId,
        quoteId,
        description: item.description,
        quantity: item.quantity,
        unitPriceInCents: item.unitPriceInCents,
        lineTotalInCents: item.lineTotalInCents,
        position: item.position,
        aiProductStatus: item.aiProductStatus,
        aiProductLibraryEntryId: item.aiProductLibraryEntryId,
        aiProductLibraryItemId: item.aiProductLibraryItemId,
        aiEvidence: item.aiEvidence,
        createdAt: now,
        updatedAt: now,
      })),
    );

    await insertQuoteActivity(tx, {
      businessId,
      inquiryId: existingQuote.inquiryId,
      quoteId,
      actorUserId,
      type: "quote.updated",
      summary: `Draft quote ${existingQuote.quoteNumber} updated.`,
      metadata: {
        quoteNumber: existingQuote.quoteNumber,
      },
      now,
    });

    return {
      updated: true,
      locked: false,
      status: existingQuote.status,
      currency: existingQuote.currency,
    } as const;
  });
}
