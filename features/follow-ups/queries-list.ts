/** Follow-up list count and page queries. */
import "server-only";

import {
  and,
  count,
  eq,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import type {
  FollowUpListQueryFilters,
  FollowUpView,
} from "@/features/follow-ups/types";
import {
  getBusinessFollowUpListCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { db } from "@/lib/db/client";
import {
  followUps,
  inquiries,
  quotes,
} from "@/lib/db/schema";

import {
  getFollowUpBaseQuery,
  getFollowUpListConditions,
  getFollowUpOrderBy,
  mapFollowUpRow,
} from "./queries-shared";
export async function getFollowUpListCountForBusiness({
  businessId,
  filters,
  timezone,
}: {
  businessId: string;
  filters: FollowUpListQueryFilters;
  timezone: string;
}): Promise<number> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessFollowUpListCacheTags(businessId));

  const conditions = getFollowUpListConditions({ businessId, filters, timezone });
  const rows = await db
    .select({ count: count() })
    .from(followUps)
    .leftJoin(inquiries, eq(followUps.inquiryId, inquiries.id))
    .leftJoin(quotes, eq(followUps.quoteId, quotes.id))
    .where(and(...conditions));

  return Number(rows[0]?.count ?? 0);
}

export async function getFollowUpListPageForBusiness({
  businessId,
  filters,
  page,
  pageSize,
  timezone,
}: {
  businessId: string;
  filters: FollowUpListQueryFilters;
  page: number;
  pageSize: number;
  timezone: string;
}): Promise<FollowUpView[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessFollowUpListCacheTags(businessId));

  const conditions = getFollowUpListConditions({ businessId, filters, timezone });
  const offset = Math.max(0, (page - 1) * pageSize);

  const rows = await getFollowUpBaseQuery()
    .where(and(...conditions))
    .orderBy(...getFollowUpOrderBy(filters.sort))
    .limit(pageSize)
    .offset(offset);

  return rows.map(mapFollowUpRow);
}

/**
 * Dismissed + completed follow-ups for the History dialog, newest first.
 * Kept lean (limit 50) — the full filterable list route remains for deep links.
 */
