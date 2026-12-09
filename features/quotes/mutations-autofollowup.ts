/**
 * Auto-follow-up enrollment controls for quotes.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  quotes,
  } from "@/lib/db/schema";

type EnableAutoFollowUpInput = {
  businessId: string;
  quoteId: string;
  delayDays: number;
  maxAttempts: number;
};

export async function enableAutoFollowUpForQuote({
  businessId,
  quoteId,
  delayDays,
  maxAttempts,
}: EnableAutoFollowUpInput) {
  const now = new Date();

  await db
    .update(quotes)
    .set({
      autoFollowUpEnabled: true,
      autoFollowUpDelayDays: delayDays,
      autoFollowUpMaxAttempts: maxAttempts,
      autoFollowUpAttempts: 0,
      autoFollowUpLastSentAt: null,
      autoFollowUpStoppedAt: null,
      updatedAt: now,
    })
    .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)));
}

/**
 * Resolve a quote's owner for legacy auto-follow-up events that predate the
 * `businessId` field. Only the trusted Inngest worker calls this; the result
 * is then passed back through the tenant-scoped update above.
 */
export async function getQuoteBusinessIdForAutoFollowUp(
  quoteId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ businessId: quotes.businessId })
    .from(quotes)
    .where(and(eq(quotes.id, quoteId), isNull(quotes.deletedAt)))
    .limit(1);

  return row?.businessId ?? null;
}

export async function stopAutoFollowUpForQuote({
  businessId,
  quoteId,
}: {
  businessId: string;
  quoteId: string;
}) {
  const now = new Date();

  await db
    .update(quotes)
    .set({
      autoFollowUpStoppedAt: now,
      updatedAt: now,
    })
    .where(and(eq(quotes.id, quoteId), eq(quotes.businessId, businessId)));
}
