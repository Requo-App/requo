/**
 * Quote send-payload read: the cached payload snapshot used when sending.
 *
 * Extracted from `queries-detail.ts`.
 */
import "server-only";

import type { GetQuoteDetailForBusinessInput } from "./queries-detail-slices";

import {
  and,
  asc,
  eq,
  isNull,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { db } from "@/lib/db/client";
import {
  quoteItems,
  quotes,
  } from "@/lib/db/schema";
import {
  getBusinessQuoteDetailCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import type {
  QuoteSendPayload,
} from "@/features/quotes/types";
import {
  tryResolveStoredQuotePublicToken,
} from "@/features/quotes/token-storage";

import { scheduleExpiredQuotesSyncForBusiness, getEffectiveQuoteStatus } from "./queries-shared";

export async function getQuoteSendPayloadForBusiness({
  businessId,
  quoteId,
}: GetQuoteDetailForBusinessInput): Promise<QuoteSendPayload | null> {
  scheduleExpiredQuotesSyncForBusiness(businessId);

  return getCachedQuoteSendPayloadForBusiness({
    businessId,
    quoteId,
  });
}

async function getCachedQuoteSendPayloadForBusiness({
  businessId,
  quoteId,
}: GetQuoteDetailForBusinessInput): Promise<QuoteSendPayload | null> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessQuoteDetailCacheTags(businessId, quoteId));

  const [quote] = await db
    .select({
      id: quotes.id,
      inquiryId: quotes.inquiryId,
      quoteNumber: quotes.quoteNumber,
      publicToken: quotes.publicToken,
      title: quotes.title,
      customerName: quotes.customerName,
      customerEmail: quotes.customerEmail,
      customerContactMethod: quotes.customerContactMethod,
      customerContactHandle: quotes.customerContactHandle,
      currency: quotes.currency,
      notes: quotes.notes,
      terms: quotes.terms,
      subtotalInCents: quotes.subtotalInCents,
      discountInCents: quotes.discountInCents,
      taxInCents: quotes.taxInCents,
      taxLabel: quotes.taxLabel,
      totalInCents: quotes.totalInCents,
      validUntil: quotes.validUntil,
      version: quotes.version,
      status: getEffectiveQuoteStatus,
      updatedAt: quotes.updatedAt,
      aiReadiness: quotes.aiReadiness,
      aiAcknowledgedAt: quotes.aiAcknowledgedAt,
      aiMissingInfo: quotes.aiMissingInfo,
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
      lineTotalInCents: quoteItems.lineTotalInCents,
      position: quoteItems.position,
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
    currency: quote.currency,
    customerEmail: quote.customerEmail,
    customerContactMethod: quote.customerContactMethod,
    customerContactHandle: quote.customerContactHandle,
    customerName: quote.customerName,
    discountInCents: quote.discountInCents,
    taxInCents: quote.taxInCents,
    taxLabel: quote.taxLabel,
    id: quote.id,
    inquiryId: quote.inquiryId,
    notes: quote.notes,
    terms: quote.terms,
    publicToken: tryResolveStoredQuotePublicToken(quote),
    quoteNumber: quote.quoteNumber,
    status: quote.status,
    subtotalInCents: quote.subtotalInCents,
    title: quote.title,
    totalInCents: quote.totalInCents,
    updatedAt: quote.updatedAt,
    validUntil: quote.validUntil,
    version: quote.version,
    aiReadiness: quote.aiReadiness,
    aiAcknowledgedAt: quote.aiAcknowledgedAt,
    aiMissingInfo: quote.aiMissingInfo,
    items,
  };
}
