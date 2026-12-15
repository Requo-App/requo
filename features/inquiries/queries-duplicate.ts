/** Duplicate-inquiry lookup by content token overlap. */
import "server-only";

import {
  and,
  eq,
} from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  inquiryDuplicates,
  } from "@/lib/db/schema";

export type InquiryDuplicateRecord = {
  id: string;
  originalInquiryId: string;
  reason: string;
  tokenOverlap: number | null;
  dismissedAt: Date | null;
};

export async function getInquiryDuplicateForBusiness({
  businessId,
  inquiryId,
}: {
  businessId: string;
  inquiryId: string;
}): Promise<InquiryDuplicateRecord | null> {
  const [duplicate] = await db
    .select({
      id: inquiryDuplicates.id,
      originalInquiryId: inquiryDuplicates.originalInquiryId,
      reason: inquiryDuplicates.reason,
      tokenOverlap: inquiryDuplicates.tokenOverlap,
      dismissedAt: inquiryDuplicates.dismissedAt,
    })
    .from(inquiryDuplicates)
    .where(
      and(
        eq(inquiryDuplicates.businessId, businessId),
        eq(inquiryDuplicates.inquiryId, inquiryId),
      ),
    )
    .limit(1);

  return duplicate ?? null;
}

