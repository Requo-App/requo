/**
 * Business quote detail composition: assembles cached core/items/activities
 * slices (queries-detail-slices) into the full detail payload.
 */
import "server-only";


import type {
  DashboardQuoteDetail,
} from "@/features/quotes/types";

import { scheduleExpiredQuotesSyncForBusiness } from "./queries-shared";

import { getCachedQuoteDetailCore, getCachedQuoteItems, getCachedQuoteActivities, type GetQuoteDetailForBusinessInput } from "./queries-detail-slices";

export async function getQuoteDetailForBusiness({
  businessId,
  quoteId,
}: GetQuoteDetailForBusinessInput): Promise<DashboardQuoteDetail | null> {
  scheduleExpiredQuotesSyncForBusiness(businessId);

  return getCachedQuoteDetailForBusiness({
    businessId,
    quoteId,
  });
}

/**
 * Whole-record quote payload.
 *
 * Composes the staged slices above so the print page, the preview page, the
 * export route, and the invoice-creation flow keep resolving one record in a
 * single call.
 */
async function getCachedQuoteDetailForBusiness({
  businessId,
  quoteId,
}: GetQuoteDetailForBusinessInput): Promise<DashboardQuoteDetail | null> {
  const [core, items, activities] = await Promise.all([
    getCachedQuoteDetailCore({ businessId, quoteId }),
    getCachedQuoteItems({ businessId, quoteId }),
    getCachedQuoteActivities({ businessId, quoteId }),
  ]);

  if (!core) {
    return null;
  }

  return { ...core, items, activities };
}
