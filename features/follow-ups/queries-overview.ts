/** Follow-up overview (dashboard attention buckets), request-cached. */
import "server-only";

import {
  and,
  asc,
  desc,
  eq,
  gte,
  isNull,
  lt,
  sql,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import type {
  FollowUpOverviewData,
} from "@/features/follow-ups/types";
import {
  getBusinessFollowUpListCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import { db } from "@/lib/db/client";
import {
  businesses,
  followUps,
  inquiries,
  quotes,
} from "@/lib/db/schema";

import {
  followUpOverviewLimit,
  getBusinessDayBounds,
  getFollowUpSelection,
  mapFollowUpRow,
} from "./queries-shared";
async function _getFollowUpOverviewForBusiness(
  businessId: string,
  timezone: string,
): Promise<FollowUpOverviewData> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessFollowUpListCacheTags(businessId));

  return withCircuitBreaker(
    `dashboard:follow-ups-overview:${businessId}`,
    () => queryFollowUpOverviewForBusiness(businessId, timezone),
  );
}

/**
 * Two-layer read (AGENTS.md "Performance & Caching"): the inner `"use cache"`
 * function handles cross-request reuse and tag invalidation, while this outer
 * `React.cache()` dedupes within a single request. The dashboard home page
 * reads this overview from two separate Suspense regions, which without the
 * outer layer resolve the cache entry twice per render.
 */
export const getFollowUpOverviewForBusiness = cache(
  _getFollowUpOverviewForBusiness,
);

async function queryFollowUpOverviewForBusiness(
  businessId: string,
  timezone: string,
): Promise<FollowUpOverviewData> {
  const { todayStart, tomorrowStart } = getBusinessDayBounds(timezone);
  const totalCount = sql<number>`count(*) over ()`;

  const [overdueRows, todayRows, upcomingRows] = await Promise.all([
    db
      .select({
        ...getFollowUpSelection(),
        totalCount,
      })
      .from(followUps)
      .innerJoin(businesses, eq(followUps.businessId, businesses.id))
      .leftJoin(inquiries, eq(followUps.inquiryId, inquiries.id))
      .leftJoin(quotes, eq(followUps.quoteId, quotes.id))
      .where(
        and(
          eq(followUps.businessId, businessId),
          eq(followUps.status, "pending"),
          isNull(followUps.deletedAt),
          lt(followUps.dueAt, todayStart),
        ),
      )
      .orderBy(asc(followUps.dueAt), desc(followUps.createdAt))
      .limit(followUpOverviewLimit),
    db
      .select({
        ...getFollowUpSelection(),
        totalCount,
      })
      .from(followUps)
      .innerJoin(businesses, eq(followUps.businessId, businesses.id))
      .leftJoin(inquiries, eq(followUps.inquiryId, inquiries.id))
      .leftJoin(quotes, eq(followUps.quoteId, quotes.id))
      .where(
        and(
          eq(followUps.businessId, businessId),
          eq(followUps.status, "pending"),
          isNull(followUps.deletedAt),
          gte(followUps.dueAt, todayStart),
          lt(followUps.dueAt, tomorrowStart),
        ),
      )
      .orderBy(asc(followUps.dueAt), desc(followUps.createdAt))
      .limit(followUpOverviewLimit),
    db
      .select({
        ...getFollowUpSelection(),
        totalCount,
      })
      .from(followUps)
      .innerJoin(businesses, eq(followUps.businessId, businesses.id))
      .leftJoin(inquiries, eq(followUps.inquiryId, inquiries.id))
      .leftJoin(quotes, eq(followUps.quoteId, quotes.id))
      .where(
        and(
          eq(followUps.businessId, businessId),
          eq(followUps.status, "pending"),
          isNull(followUps.deletedAt),
          gte(followUps.dueAt, tomorrowStart),
        ),
      )
      .orderBy(asc(followUps.dueAt), desc(followUps.createdAt))
      .limit(followUpOverviewLimit),
  ]);

  return {
    overdue: overdueRows.map(mapFollowUpRow),
    dueToday: todayRows.map(mapFollowUpRow),
    upcoming: upcomingRows.map(mapFollowUpRow),
    counts: {
      overdue: Number(overdueRows[0]?.totalCount ?? 0),
      dueToday: Number(todayRows[0]?.totalCount ?? 0),
      upcoming: Number(upcomingRows[0]?.totalCount ?? 0),
    },
  };
}

