/** Follow-ups by parent record: inquiries and quotes. */
import "server-only";

import {
  and,
  asc,
  desc,
  eq,
  isNull,
  sql,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import type {
  FollowUpView,
} from "@/features/follow-ups/types";
import {
  getBusinessFollowUpListCacheTags,
  getBusinessInquiryDetailCacheTags,
  getBusinessQuoteDetailCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import {
  followUps,
} from "@/lib/db/schema";

import {
  getFollowUpBaseQuery,
  mapFollowUpRow,
} from "./queries-shared";
export async function getFollowUpsForInquiry({
  businessId,
  inquiryId,
}: {
  businessId: string;
  inquiryId: string;
}): Promise<FollowUpView[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(
    ...getBusinessFollowUpListCacheTags(businessId),
    ...getBusinessInquiryDetailCacheTags(businessId, inquiryId),
  );

  const rows = await getFollowUpBaseQuery()
    .where(
      and(eq(followUps.businessId, businessId), eq(followUps.inquiryId, inquiryId), isNull(followUps.deletedAt)),
    )
    .orderBy(
      sql`case when ${followUps.status} = 'pending' then 0 else 1 end`,
      asc(followUps.dueAt),
      desc(followUps.createdAt),
    );

  return rows.map(mapFollowUpRow);
}

export async function getFollowUpsForQuote({
  businessId,
  quoteId,
}: {
  businessId: string;
  quoteId: string;
}): Promise<FollowUpView[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(
    ...getBusinessFollowUpListCacheTags(businessId),
    ...getBusinessQuoteDetailCacheTags(businessId, quoteId),
  );

  const rows = await getFollowUpBaseQuery()
    .where(
      and(eq(followUps.businessId, businessId), eq(followUps.quoteId, quoteId), isNull(followUps.deletedAt)),
    )
    .orderBy(
      sql`case when ${followUps.status} = 'pending' then 0 else 1 end`,
      asc(followUps.dueAt),
      desc(followUps.createdAt),
    );

  return rows.map(mapFollowUpRow);
}

