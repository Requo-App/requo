/**
 * Public quote-response loaders: the locked quote+business row and the
 * existing acceptance row for the current version.
 *
 * Extracted from `mutations-response-public.ts`.
 */
import "server-only";

import { and, eq, isNull } from "drizzle-orm";

import type { QuoteStatus } from "@/features/quotes/types";
import type { PlanTier } from "@/lib/plans/plans";

import { db } from "@/lib/db/client";
import {
  quoteAcceptances,
  quotes,
  businesses,
  } from "@/lib/db/schema";
import {
  getQuotePublicTokenLookupCondition,
} from "@/features/quotes/token-storage";

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type PublicQuoteResponseRow = {
  id: string;
  businessId: string;
  businessSlug: string;
  businessName: string;
  businessPlan: PlanTier;
  inquiryId: string | null;
  quoteNumber: string;
  title: string;
  customerName: string;
  customerEmail: string | null;
  publicToken: string | null;
  status: QuoteStatus;
  version: number;
  currency: string;
  notes: string | null;
  terms: string | null;
  subtotalInCents: number;
  discountInCents: number;
  taxInCents: number;
  taxLabel: string | null;
  validUntil: string;
  sentAt: Date | null;
  totalInCents: number;
  notifyOnQuoteResponse: boolean;
  notifyInAppOnQuoteResponse: boolean;
  notifyPushOnQuoteResponse: boolean;
};

export async function loadPublicQuoteForResponse(
  tx: DbTransaction,
  token: string,
): Promise<PublicQuoteResponseRow | undefined> {
const [existingQuote] = await tx
  .select({
    id: quotes.id,
    businessId: quotes.businessId,
    businessSlug: businesses.slug,
    businessName: businesses.name,
    businessPlan: businesses.plan,
    inquiryId: quotes.inquiryId,
    quoteNumber: quotes.quoteNumber,
    title: quotes.title,
    customerName: quotes.customerName,
    customerEmail: quotes.customerEmail,
    publicToken: quotes.publicToken,
    status: quotes.status,
    version: quotes.version,
    currency: quotes.currency,
    notes: quotes.notes,
    terms: quotes.terms,
    subtotalInCents: quotes.subtotalInCents,
    discountInCents: quotes.discountInCents,
    taxInCents: quotes.taxInCents,
    taxLabel: quotes.taxLabel,
    validUntil: quotes.validUntil,
    sentAt: quotes.sentAt,
    totalInCents: quotes.totalInCents,
    notifyOnQuoteResponse: businesses.notifyOnQuoteResponse,
    notifyInAppOnQuoteResponse: businesses.notifyInAppOnQuoteResponse,
    notifyPushOnQuoteResponse: businesses.notifyPushOnQuoteResponse,
  })
  .from(quotes)
  .innerJoin(businesses, eq(quotes.businessId, businesses.id))
  .where(
    and(
      getQuotePublicTokenLookupCondition(token),
      isNull(quotes.deletedAt),
      isNull(quotes.archivedAt),
      isNull(businesses.deletedAt),
      isNull(businesses.archivedAt),
    ),
  )
  .limit(1)
  .for("update", { of: quotes });
  return existingQuote as PublicQuoteResponseRow | undefined;
}

export async function loadExistingAcceptance(
  tx: DbTransaction,
  quoteId: string,
  quoteVersion: number,
) {
const [existingAcceptance] = await tx
  .select({
    id: quoteAcceptances.id,
    signerName: quoteAcceptances.signerName,
    acceptedAt: quoteAcceptances.acceptedAt,
    quoteVersion: quoteAcceptances.quoteVersion,
  })
  .from(quoteAcceptances)
  .where(
    and(
      eq(quoteAcceptances.quoteId, quoteId),
      eq(quoteAcceptances.quoteVersion, quoteVersion),
    ),
  )
  .limit(1);
  return existingAcceptance;
}
