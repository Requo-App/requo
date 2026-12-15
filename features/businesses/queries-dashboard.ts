/** Business dashboard summary data (weekly inquiry counts and coverage). */
import "server-only";

import {
  and,
  eq,
  sql,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import type {
  BusinessDashboardSummaryData,
} from "@/features/businesses/types";
import {
  getNonDeletedQuoteCondition,
} from "@/features/quotes/queries";
import {
  getBusinessAnalyticsCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import { db } from "@/lib/db/client";
import { inquiries, quotes } from "@/lib/db/schema";

export function createEmptyBusinessDashboardSummaryData(): BusinessDashboardSummaryData {
  return {
    totalInquiries: 0,
    totalQuotes: 0,
    inquiriesThisWeek: 0,
    inquiryCoverageRate: 0,
    wonCount: 0,
    lostCount: 0,
  };
}

export async function _getBusinessDashboardSummaryData(
  businessId: string,
): Promise<BusinessDashboardSummaryData> {
  try {
    return await withCircuitBreaker(
      `dashboard:summary:${businessId}`,
      () => getCachedBusinessDashboardSummaryData(businessId),
    );
  } catch (error) {
    console.error(
      "Failed to load business dashboard summary data.",
      { businessId },
      error,
    );

    return createEmptyBusinessDashboardSummaryData();
  }
}

/**
 * Two-layer read (AGENTS.md "Performance & Caching"): the inner `"use cache"`
 * function handles cross-request reuse and tag invalidation, while this outer
 * `React.cache()` dedupes within a single request so the KPI and
 * needs-attention regions share one call instead of repeating it.
 */
export const getBusinessDashboardSummaryData = cache(
  _getBusinessDashboardSummaryData,
);

export async function getCachedBusinessDashboardSummaryData(
  businessId: string,
): Promise<BusinessDashboardSummaryData> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessAnalyticsCacheTags(businessId));

  const thisWeekStart = new Date();

  thisWeekStart.setUTCDate(thisWeekStart.getUTCDate() - 6);
  thisWeekStart.setUTCHours(0, 0, 0, 0);
  const thisWeekStartIso = thisWeekStart.toISOString();

  const [inquirySummaryRows, quoteSummaryRows] = await Promise.all([
    db
      .select({
        totalInquiries: sql<number>`count(*)`.as("total_inquiries"),
        inquiriesThisWeek: sql<number>`count(*) filter (where ${inquiries.submittedAt} >= ${thisWeekStartIso}::timestamptz)`.as(
          "inquiries_this_week",
        ),
        wonCount:
          sql<number>`count(*) filter (where ${inquiries.status} = 'won')`.as(
            "won_count",
          ),
        lostCount:
          sql<number>`count(*) filter (where ${inquiries.status} = 'lost')`.as(
            "lost_count",
          ),
      })
      .from(inquiries)
      .where(and(eq(inquiries.businessId, businessId), )),
    db
      .select({
        totalQuotes: sql<number>`count(*)`.as("total_quotes"),
        linkedInquiryCount: sql<number>`count(distinct ${quotes.inquiryId}) filter (where ${quotes.inquiryId} is not null)`.as(
          "linked_inquiry_count",
        ),
      })
      .from(quotes)
      .where(and(eq(quotes.businessId, businessId), getNonDeletedQuoteCondition())),
  ]);

  const totalInquiries = Number(inquirySummaryRows[0]?.totalInquiries ?? 0);
  const totalQuotes = Number(quoteSummaryRows[0]?.totalQuotes ?? 0);
  const linkedInquiryCount = Number(quoteSummaryRows[0]?.linkedInquiryCount ?? 0);

  return {
    totalInquiries,
    totalQuotes,
    inquiriesThisWeek: Number(inquirySummaryRows[0]?.inquiriesThisWeek ?? 0),
    inquiryCoverageRate: totalInquiries ? linkedInquiryCount / totalInquiries : 0,
    wonCount: Number(inquirySummaryRows[0]?.wonCount ?? 0),
    lostCount: Number(inquirySummaryRows[0]?.lostCount ?? 0),
  };
}

