/** Shared cache-tag computation for quote server actions. */

import {
  getBusinessInquiryDetailCacheTags,
  getBusinessQuoteDetailCacheTags,
  getBusinessQuoteListCacheTags,
  uniqueCacheTags,
} from "@/lib/cache/business-tags";

export function getQuoteMutationCacheTags(
  businessId: string,
  quoteId?: string | null,
  inquiryId?: string | null,
) {
  return uniqueCacheTags([
    ...getBusinessQuoteListCacheTags(businessId),
    ...(quoteId ? getBusinessQuoteDetailCacheTags(businessId, quoteId) : []),
    ...(inquiryId
      ? getBusinessInquiryDetailCacheTags(businessId, inquiryId)
      : []),
  ]);
}

