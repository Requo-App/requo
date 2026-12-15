/**
 * Public quote reads by token: customer-visible scope and the public quote payload.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  and,
  asc,
  eq,
  isNull,
} from "drizzle-orm";
import { connection } from "next/server";
import { cache } from "react";

import { db } from "@/lib/db/client";
import {
  quoteAcceptances,
  quoteItems,
  quotes,
  businesses,
  } from "@/lib/db/schema";
import { getEffectivePlanForBusiness } from "@/lib/billing/subscription-service";
import type {
  PublicQuoteView,
} from "@/features/quotes/types";
import { getCustomerScheduleForQuote } from "@/features/payment-schedules/queries";
import { listCustomerVisibleScopeBlocksForQuote } from "@/features/scope-blocks/queries";
import {
  getQuotePublicTokenLookupCondition,
} from "@/features/quotes/token-storage";

import { getEffectiveQuoteStatus, scheduleExpiredQuoteSyncForPublicToken } from "./queries-shared";

/**
 * Customer-visible scope and the payment schedule an acceptance would freeze.
 * Shared by the public quote page, the owner previews, and print/PDF so every
 * surface renders the same contract.
 */
export async function getQuoteCustomerVisibleScopeForBusiness(input: {
  businessId: string;
  quoteId: string;
}): Promise<{
  scopeBlocks: PublicQuoteView["scopeBlocks"];
  paymentSchedule: PublicQuoteView["paymentSchedule"];
}> {
  const [scopeBlocks, schedule] = await Promise.all([
    listCustomerVisibleScopeBlocksForQuote(input),
    getCustomerScheduleForQuote(input),
  ]);

  return {
    scopeBlocks,
    paymentSchedule: schedule
      ? {
          version: schedule.version,
          items: schedule.items.map((item) => ({
            id: item.id,
            label: item.label,
            category: item.category,
            amountCents: item.computedAmountCents,
            dueDate: item.dueDate,
            dueCondition: item.dueCondition,
          })),
        }
      : null,
  };
}

async function getPublicQuoteByTokenImpl(
  token: string,
): Promise<PublicQuoteView | null> {
  // Dynamic per-token page: `after()` below uses the clock, which is
  // unstable during prerender. Opt into request-time rendering first.
  await connection();
  scheduleExpiredQuoteSyncForPublicToken(token);

  const [quote] = await db
    .select({
      id: quotes.id,
      businessId: quotes.businessId,
      quoteNumber: quotes.quoteNumber,
      title: quotes.title,
      businessName: businesses.name,
      businessSlug: businesses.slug,
      businessShortDescription: businesses.shortDescription,
      businessContactEmail: businesses.contactEmail,
      businessLogoStoragePath: businesses.logoStoragePath,
      customerName: quotes.customerName,
      customerEmail: quotes.customerEmail,
      customerContactMethod: quotes.customerContactMethod,
      customerContactHandle: quotes.customerContactHandle,
      currency: quotes.currency,
      notes: quotes.notes,
      terms: quotes.terms,
      validUntil: quotes.validUntil,
      version: quotes.version,
      status: getEffectiveQuoteStatus,
      subtotalInCents: quotes.subtotalInCents,
      discountInCents: quotes.discountInCents,
      taxInCents: quotes.taxInCents,
      taxLabel: quotes.taxLabel,
      totalInCents: quotes.totalInCents,
      sentAt: quotes.sentAt,
      acceptedAt: quotes.acceptedAt,
      publicViewedAt: quotes.publicViewedAt,
      customerRespondedAt: quotes.customerRespondedAt,
      customerResponseMessage: quotes.customerResponseMessage,
    })
    .from(quotes)
    .innerJoin(businesses, eq(quotes.businessId, businesses.id))
    .where(
      and(
        getQuotePublicTokenLookupCondition(token),
        isNull(quotes.deletedAt),
        isNull(businesses.deletedAt),
        isNull(businesses.deletedAt),
        isNull(businesses.archivedAt),
      ),
    )
    .limit(1);

  if (!quote || quote.status === "draft") {
    return null;
  }

  const businessPlan = await getEffectivePlanForBusiness(quote.businessId);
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
    .where(eq(quoteItems.quoteId, quote.id))
    .orderBy(asc(quoteItems.position), asc(quoteItems.createdAt));

  const [customerScope, acceptanceRow] = await Promise.all([
    getQuoteCustomerVisibleScopeForBusiness({
      businessId: quote.businessId,
      quoteId: quote.id,
    }),
    db
      .select({
        id: quoteAcceptances.id,
        quoteVersion: quoteAcceptances.quoteVersion,
        signerName: quoteAcceptances.signerName,
        signerEmail: quoteAcceptances.signerEmail,
        acceptanceMethod: quoteAcceptances.acceptanceMethod,
        acceptanceText: quoteAcceptances.acceptanceText,
        acceptanceTextVersion: quoteAcceptances.acceptanceTextVersion,
        snapshotHash: quoteAcceptances.snapshotHash,
        acceptedAt: quoteAcceptances.acceptedAt,
      })
      .from(quoteAcceptances)
      .where(eq(quoteAcceptances.quoteId, quote.id))
      .limit(1),
  ]);

  const [acceptance] = acceptanceRow;

  return {
    acceptedAt: quote.acceptedAt,
    businessId: quote.businessId,
    businessContactEmail: quote.businessContactEmail,
    businessName: quote.businessName,
    businessSlug: quote.businessSlug,
    businessPlan,
    businessShortDescription: quote.businessShortDescription,
    businessLogoStoragePath: quote.businessLogoStoragePath,
    currency: quote.currency,
    customerEmail: quote.customerEmail,
    customerContactMethod: quote.customerContactMethod,
    customerContactHandle: quote.customerContactHandle,
    customerName: quote.customerName,
    customerRespondedAt: quote.customerRespondedAt,
    customerResponseMessage: quote.customerResponseMessage,
    discountInCents: quote.discountInCents,
    taxInCents: quote.taxInCents,
    taxLabel: quote.taxLabel,
    id: quote.id,
    notes: quote.notes,
    terms: quote.terms,
    version: quote.version,
    publicViewedAt: quote.publicViewedAt,
    quoteNumber: quote.quoteNumber,
    sentAt: quote.sentAt,
    status: quote.status,
    subtotalInCents: quote.subtotalInCents,
    token,
    title: quote.title,
    totalInCents: quote.totalInCents,
    validUntil: quote.validUntil,
    items,
    scopeBlocks: customerScope.scopeBlocks,
    paymentSchedule: customerScope.paymentSchedule,
    acceptance: acceptance ?? null,
  };
}

export const getPublicQuoteByToken = cache(getPublicQuoteByTokenImpl);
