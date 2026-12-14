/**
 * Quote expiry sync: per-business, global, and public-token entry points.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, isNull, lt } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  quotes,
  } from "@/lib/db/schema";
import {
  getTodayUtcDateString,
} from "@/features/quotes/utils";
import {
  getQuotePublicTokenLookupCondition,
} from "@/features/quotes/token-storage";

import { expireQuoteRows, terminateFollowUpsForExpiredQuotes } from "./mutations-shared";

export async function syncExpiredQuotesForBusiness(businessId: string) {
  const today = getTodayUtcDateString();
  const rows = await db
    .select({
      id: quotes.id,
      businessId: quotes.businessId,
      inquiryId: quotes.inquiryId,
      quoteNumber: quotes.quoteNumber,
    })
    .from(quotes)
    .where(
      and(
        eq(quotes.businessId, businessId),
        eq(quotes.status, "sent"),
        isNull(quotes.deletedAt),
        lt(quotes.validUntil, today),
      ),
    );

  if (!rows.length) {
    return 0;
  }

  const { count, expired } = await db.transaction((tx) => expireQuoteRows(tx, rows));

  await terminateFollowUpsForExpiredQuotes(expired);

  return count;
}

/**
 * Sweep all sent quotes whose validity date has passed across every business.
 *
 * Called from the daily cron to keep expired quotes reconciled even when
 * nobody opens the quote list. The per-business helper still runs on read
 * paths as a fast secondary reconciliation.
 *
 * Processed in batches to keep transactions bounded; iterates until no rows
 * remain so a one-off backlog after a cron outage still drains.
 */
export async function syncExpiredQuotesGlobal({
  batchSize = 200,
  maxBatches = 50,
}: {
  batchSize?: number;
  maxBatches?: number;
} = {}) {
  const today = getTodayUtcDateString();
  let totalExpired = 0;
  let batches = 0;

  while (batches < maxBatches) {
    const rows = await db
      .select({
        id: quotes.id,
        businessId: quotes.businessId,
        inquiryId: quotes.inquiryId,
        quoteNumber: quotes.quoteNumber,
      })
      .from(quotes)
      .where(
        and(
          eq(quotes.status, "sent"),
          isNull(quotes.deletedAt),
          lt(quotes.validUntil, today),
        ),
      )
      .limit(batchSize);

    if (rows.length === 0) {
      break;
    }

    const { expired } = await db.transaction((tx) => expireQuoteRows(tx, rows));

    await terminateFollowUpsForExpiredQuotes(expired);

    totalExpired += rows.length;
    batches += 1;

    if (rows.length < batchSize) {
      break;
    }
  }

  return { expired: totalExpired, batches };
}

export async function syncExpiredQuoteForPublicToken(token: string) {
  const today = getTodayUtcDateString();
  const rows = await db
    .select({
      id: quotes.id,
      businessId: quotes.businessId,
      inquiryId: quotes.inquiryId,
      quoteNumber: quotes.quoteNumber,
    })
    .from(quotes)
    .where(
      and(
        getQuotePublicTokenLookupCondition(token),
        eq(quotes.status, "sent"),
        isNull(quotes.deletedAt),
        lt(quotes.validUntil, today),
      ),
    )
    .limit(1);

  if (!rows.length) {
    return 0;
  }

  const { count, expired } = await db.transaction((tx) => expireQuoteRows(tx, rows));

  await terminateFollowUpsForExpiredQuotes(expired);

  return count;
}
