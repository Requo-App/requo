/**
 * Quote CSV export rows (bounded by quoteExportRowLimit).
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  and,
  asc,
  desc,
  gte,
  lte,
} from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  quotes,
  } from "@/lib/db/schema";

import { getEffectiveQuoteStatus, scheduleExpiredQuotesSyncForBusiness, getQuoteListConditions, type GetQuoteListForBusinessInput } from "./queries-shared";

type QuoteExportRow = {
  id: string;
  inquiryId: string | null;
  quoteNumber: string;
  title: string;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  totalInCents: number;
  currency: string;
  validUntil: string;
  status: string;
  archivedAt: Date | null;
  voidedAt: Date | null;
  createdAt: Date;
  sentAt: Date | null;
  customerRespondedAt: Date | null;
};

/**
 * Upper bound for the quote CSV export.
 *
 * The export materializes every row in memory, so the result set is capped.
 * Say so instead of silently truncating the file.
 */
export const quoteExportRowLimit = 10_000;

export async function getQuoteExportRowsForBusiness({
  businessId,
  filters,
  from,
  to,
}: GetQuoteListForBusinessInput & {
  from?: string;
  to?: string;
}): Promise<QuoteExportRow[]> {
  scheduleExpiredQuotesSyncForBusiness(businessId);

  const conditions = getQuoteListConditions({
    businessId,
    filters,
  });
  if (from) {
    conditions.push(gte(quotes.createdAt, new Date(`${from}T00:00:00.000Z`)));
  }
  if (to) {
    conditions.push(lte(quotes.createdAt, new Date(`${to}T23:59:59.999Z`)));
  }
  const createdAtSort = filters.sort === "oldest" ? asc : desc;

  return db
    .select({
      id: quotes.id,
      inquiryId: quotes.inquiryId,
      quoteNumber: quotes.quoteNumber,
      title: quotes.title,
      customerName: quotes.customerName,
      customerEmail: quotes.customerEmail,
      customerContactMethod: quotes.customerContactMethod,
      customerContactHandle: quotes.customerContactHandle,
      totalInCents: quotes.totalInCents,
      currency: quotes.currency,
      validUntil: quotes.validUntil,
      status: getEffectiveQuoteStatus,
      archivedAt: quotes.archivedAt,
      voidedAt: quotes.voidedAt,
      createdAt: quotes.createdAt,
      sentAt: quotes.sentAt,
      customerRespondedAt: quotes.customerRespondedAt,
    })
    .from(quotes)
    .where(and(...conditions))
    .orderBy(createdAtSort(quotes.createdAt))
    .limit(quoteExportRowLimit + 1);
}
