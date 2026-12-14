/**
 * Auxiliary single-quote reads: inquiry prefill, revision requests, acceptance, preview contact email.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { quoteRevisionRequests } from "@/lib/db/schema/quotes";
import type { QuoteRevisionRequest } from "@/features/quotes/types";

import {
  and,
  desc,
  eq,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { db } from "@/lib/db/client";
import {
  inquiries,
  quoteAcceptances,
  businesses,
  } from "@/lib/db/schema";
import {
  getEffectiveInquiryStatus,
  getInquiryRecordState,
} from "@/features/inquiries/queries";
import {
  getBusinessInquiryDetailCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import type {
  QuoteInquiryPrefill,
} from "@/features/quotes/types";

type GetInquiryQuotePrefillForBusinessInput = {
  businessId: string;
  inquiryId: string;
};

export async function getInquiryQuotePrefillForBusiness({
  businessId,
  inquiryId,
}: GetInquiryQuotePrefillForBusinessInput): Promise<QuoteInquiryPrefill | null> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInquiryDetailCacheTags(businessId, inquiryId));

  const [inquiry] = await db
    .select({
      id: inquiries.id,
      customerName: inquiries.customerName,
      customerEmail: inquiries.customerEmail,
      customerContactMethod: inquiries.customerContactMethod,
      customerContactHandle: inquiries.customerContactHandle,
      subject: inquiries.subject,
      status: getEffectiveInquiryStatus,
      recordState: getInquiryRecordState,
      details: inquiries.details,
      requestedDeadline: inquiries.requestedDeadline,
      budgetText: inquiries.budgetText,
    })
    .from(inquiries)
    .where(
      and(
        eq(inquiries.id, inquiryId),
        eq(inquiries.businessId, businessId),
      ),
    )
    .limit(1);

  return inquiry ?? null;
}

export async function getRevisionRequestsForQuote(
  businessId: string,
  quoteId: string,
): Promise<QuoteRevisionRequest[]> {
  const requests = await db
    .select({
      id: quoteRevisionRequests.id,
      quoteId: quoteRevisionRequests.quoteId,
      version: quoteRevisionRequests.version,
      message: quoteRevisionRequests.message,
      itemComments: quoteRevisionRequests.itemComments,
      status: quoteRevisionRequests.status,
      createdAt: quoteRevisionRequests.createdAt,
      resolvedAt: quoteRevisionRequests.resolvedAt,
    })
    .from(quoteRevisionRequests)
    .where(
      and(
        eq(quoteRevisionRequests.quoteId, quoteId),
        eq(quoteRevisionRequests.businessId, businessId),
      ),
    )
    .orderBy(desc(quoteRevisionRequests.createdAt));

  return requests as QuoteRevisionRequest[];
}

export async function getAcceptanceForBusiness({
  businessId,
  quoteId,
}: {
  businessId: string;
  quoteId: string;
}) {
  const [row] = await db
    .select({
      id: quoteAcceptances.id,
      quoteVersion: quoteAcceptances.quoteVersion,
      signerName: quoteAcceptances.signerName,
      signerEmail: quoteAcceptances.signerEmail,
      acceptanceMethod: quoteAcceptances.acceptanceMethod,
      acceptanceText: quoteAcceptances.acceptanceText,
      acceptanceTextVersion: quoteAcceptances.acceptanceTextVersion,
      snapshot: quoteAcceptances.snapshot,
      snapshotHash: quoteAcceptances.snapshotHash,
      acceptedAt: quoteAcceptances.acceptedAt,
    })
    .from(quoteAcceptances)
    .where(
      and(
        eq(quoteAcceptances.businessId, businessId),
        eq(quoteAcceptances.quoteId, quoteId),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function getBusinessContactEmailForPreview(
  businessId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ contactEmail: businesses.contactEmail })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  return row?.contactEmail ?? null;
}
