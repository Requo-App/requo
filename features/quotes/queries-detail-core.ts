/**
 * Quote with-items aggregate read: quote row plus its line items in one query.
 */
import "server-only";

import {
  and,
  asc,
  eq,
  isNull,
} from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  quoteItems,
  quotes,
  } from "@/lib/db/schema";

type QuoteWithItems = {
  id: string;
  title: string;
  notes: string | null;
  terms: string | null;
  validUntil: string;
  createdAt: Date;
  items: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPriceInCents: number;
  }>;
};

export async function getQuoteWithItemsForBusiness({
  businessId,
  quoteId,
}: {
  businessId: string;
  quoteId: string;
}): Promise<QuoteWithItems | null> {
  const [quote] = await db
    .select({
      id: quotes.id,
      title: quotes.title,
      notes: quotes.notes,
      terms: quotes.terms,
      validUntil: quotes.validUntil,
      createdAt: quotes.createdAt,
    })
    .from(quotes)
    .where(
      and(
        eq(quotes.id, quoteId),
        eq(quotes.businessId, businessId),
        isNull(quotes.deletedAt),
      ),
    )
    .limit(1);

  if (!quote) {
    return null;
  }

  const items = await db
    .select({
      id: quoteItems.id,
      description: quoteItems.description,
      quantity: quoteItems.quantity,
      unitPriceInCents: quoteItems.unitPriceInCents,
    })
    .from(quoteItems)
    .where(
      and(
        eq(quoteItems.businessId, businessId),
        eq(quoteItems.quoteId, quoteId),
      ),
    )
    .orderBy(asc(quoteItems.position), asc(quoteItems.createdAt));

  return {
    id: quote.id,
    title: quote.title,
    notes: quote.notes,
    terms: quote.terms,
    validUntil: quote.validUntil,
    createdAt: quote.createdAt,
    items,
  };
}
