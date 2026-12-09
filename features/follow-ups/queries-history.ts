/** Dismissed/completed history and the suggestion-message AI context. */
import "server-only";

import {
  and,
  desc,
  eq,
  isNull,
  or,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import type {
  FollowUpView,
} from "@/features/follow-ups/types";
import {
  getBusinessFollowUpListCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { db } from "@/lib/db/client";
import {
  businesses,
  followUps,
  inquiries,
  quotes,
} from "@/lib/db/schema";

import {
  getFollowUpBaseQuery,
  getQuotePublicUrl,
  mapFollowUpRow,
} from "./queries-shared";
/**
 * Dismissed + completed follow-ups for the History dialog, newest first.
 * Kept lean (limit 50) — the full filterable list route remains for deep links.
 */
export async function getFollowUpHistoryForBusiness({
  businessId,
  limit = 50,
}: {
  businessId: string;
  limit?: number;
}): Promise<FollowUpView[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessFollowUpListCacheTags(businessId));

  const rows = await getFollowUpBaseQuery()
    .where(
      and(
        eq(followUps.businessId, businessId),
        isNull(followUps.deletedAt),
        or(eq(followUps.status, "completed"), eq(followUps.status, "skipped"))!,
      ),
    )
    .orderBy(desc(followUps.updatedAt))
    .limit(limit);

  return rows.map(mapFollowUpRow);
}

/**
 * Context for the AI message generator.
 *
 * Everything the model sees is loaded from the tenant's own records — the
 * client only names the follow-up, never the customer, the business or the
 * quote link.
 */
export async function getFollowUpAiContextForBusiness({
  businessId,
  followUpId,
}: {
  businessId: string;
  followUpId: string;
}): Promise<{
  title: string;
  reason: string;
  channel: string;
  customerName: string;
  recordKind: "inquiry" | "quote";
  quoteUrl: string | null;
  quoteViewed: boolean;
} | null> {
  const [row] = await db
    .select({
      title: followUps.title,
      reason: followUps.reason,
      channel: followUps.channel,
      inquiryId: followUps.inquiryId,
      quoteId: followUps.quoteId,
      inquiryCustomerName: inquiries.customerName,
      quoteCustomerName: quotes.customerName,
      quotePublicToken: quotes.publicToken,
      quoteViewedAt: quotes.publicViewedAt,
    })
    .from(followUps)
    .innerJoin(businesses, eq(followUps.businessId, businesses.id))
    .leftJoin(inquiries, eq(followUps.inquiryId, inquiries.id))
    .leftJoin(quotes, eq(followUps.quoteId, quotes.id))
    .where(
      and(
        eq(followUps.id, followUpId),
        eq(followUps.businessId, businessId),
        isNull(followUps.deletedAt),
      ),
    )
    .limit(1);

  if (!row) {
    return null;
  }

  return {
    title: row.title,
    reason: row.reason,
    channel: row.channel,
    customerName: row.quoteCustomerName ?? row.inquiryCustomerName ?? "the customer",
    recordKind: row.quoteId ? "quote" : "inquiry",
    quoteUrl: getQuotePublicUrl(row.quotePublicToken),
    quoteViewed: Boolean(row.quoteViewedAt),
  };
}
