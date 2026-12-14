/**
 * Business inquiry listing: operational/view filter conditions, counts,
 * paged rows, and filtered id selection.
 */
import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import type {
  InquiryRecordView,
} from "@/features/inquiries/types";

import {
  getEffectiveInquiryStatus as effectiveInquiryStatus,
  getInquiryRecordState as inquiryRecordState,
} from "@/features/inquiries/status-sql";

export const getEffectiveInquiryStatus = effectiveInquiryStatus;
export const getInquiryRecordState = inquiryRecordState;
import {
  getBusinessInquiryListCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import { db } from "@/lib/db/client";
import {
  followUps,
  inquiries,
  services,
  } from "@/lib/db/schema";
import type {
  DashboardInquiryListItem,
  InquiryListQueryFilters,
} from "@/features/inquiries/types";
import { normalizeInquirySource } from "@/features/inquiries/types";

export type GetInquiryListForBusinessInput = {
  businessId: string;
  filters: InquiryListQueryFilters;
};

export function getOperationalInquiryCondition() {
  return and(isNull(inquiries.deletedAt), isNull(inquiries.archivedAt));
}

function getInquiryViewCondition(view: InquiryRecordView) {
  switch (view) {
    case "archived":
      return and(isNull(inquiries.deletedAt), isNotNull(inquiries.archivedAt));
    case "active":
    default:
      return and(isNull(inquiries.deletedAt), isNull(inquiries.archivedAt));
  }
}

export function getInquiryListConditions({
  businessId,
  filters,
}: GetInquiryListForBusinessInput) {
  const conditions = [
    eq(inquiries.businessId, businessId),
    getInquiryViewCondition(filters.view),
  ];

  if (filters.status !== "all") {
    conditions.push(
      sql`${getEffectiveInquiryStatus} = ${filters.status}`,
    );
  }

  if (filters.source && filters.source !== "all") {
    const canonicalSource = normalizeInquirySource(filters.source);
    const legacyEquivalents = Object.entries({
      "public-inquiry-page": "service_form",
      "manual-dashboard": "manual",
      ai_agent: "ai_assistant",
      ai_agent_handoff: "ai_assistant",
      ai: "ai_assistant",
    } as const)
      .filter(([, canonical]) => canonical === canonicalSource)
      .map(([legacy]) => legacy);
    conditions.push(
      or(
        eq(inquiries.source, canonicalSource),
        ...legacyEquivalents.map((legacy) => eq(inquiries.source, legacy)),
      )!,
    );
  }

  if (filters.q) {
    const pattern = `%${filters.q}%`;

    conditions.push(
      or(
        ilike(inquiries.customerName, pattern),
        ilike(inquiries.customerEmail, pattern),
        ilike(inquiries.details, pattern),
        ilike(inquiries.subject, pattern),
      )!,
    );
  }

  if (filters.form !== "all") {
    conditions.push(eq(services.slug, filters.form));
  }

  if (filters.escalated) {
    conditions.push(eq(inquiries.escalated, true));
  }

  if (filters.unread) {
    conditions.push(isNull(inquiries.firstViewedAt));
  }

  return conditions;
}

export async function getInquiryListCountForBusiness({
  businessId,
  filters,
}: GetInquiryListForBusinessInput): Promise<number> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInquiryListCacheTags(businessId));

  const conditions = getInquiryListConditions({
    businessId,
    filters,
  });

  const rows = await withCircuitBreaker(
    `dashboard:inquiries-count:${businessId}`,
    () =>
      db
        .select({
          count: count(),
        })
        .from(inquiries)
        .leftJoin(
          services,
          eq(inquiries.serviceId, services.id),
        )
        .where(and(...conditions)),
  );

  return Number(rows[0]?.count ?? 0);
}

/**
 * Shared per-business unread count for the Inquiries nav badge and the
 * "Unread only" filter chip. Unread = never opened (`firstViewedAt IS NULL`)
 * and still active (excludes archived/deleted). Tagged with the inquiry list
 * tags so every existing inquiry mutation invalidates it automatically.
 */
export async function getUnreadInquiryCountForBusiness({
  businessId,
}: {
  businessId: string;
}): Promise<number> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInquiryListCacheTags(businessId));

  const rows = await withCircuitBreaker(
    `dashboard:inquiries-unread-count:${businessId}`,
    () =>
      db
        .select({ count: count() })
        .from(inquiries)
        .where(
          and(
            eq(inquiries.businessId, businessId),
            isNull(inquiries.firstViewedAt),
            isNull(inquiries.archivedAt),
            isNull(inquiries.deletedAt),
          ),
        ),
  );

  return Number(rows[0]?.count ?? 0);
}

type GetInquiryListPageForBusinessInput = GetInquiryListForBusinessInput & {
  page: number;
  pageSize: number;
};

export async function getInquiryListPageForBusiness({
  businessId,
  filters,
  page,
  pageSize,
}: GetInquiryListPageForBusinessInput): Promise<DashboardInquiryListItem[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInquiryListCacheTags(businessId));

  const conditions = getInquiryListConditions({
    businessId,
    filters,
  });

  const submittedAtSort = filters.sort === "oldest" ? asc : desc;
  const createdAtSort = filters.sort === "oldest" ? asc : desc;
  const offset = Math.max(0, (page - 1) * pageSize);

  const orderByClause =
    [submittedAtSort(inquiries.submittedAt), createdAtSort(inquiries.createdAt)];

  return withCircuitBreaker(
    `dashboard:inquiries:${businessId}`,
    () =>
      db
        .select({
          id: inquiries.id,
          serviceId: inquiries.serviceId,
          serviceName: services.name,
          serviceSlug: services.slug,
          source: inquiries.source,
          customerName: inquiries.customerName,
          customerEmail: inquiries.customerEmail,
          serviceCategory: inquiries.serviceCategory,
          budgetText: inquiries.budgetText,
          status: getEffectiveInquiryStatus,
          recordState: getInquiryRecordState,
          subject: inquiries.subject,
          archivedAt: inquiries.archivedAt,
          escalated: inquiries.escalated,
          pendingFollowUpCount: sql<number>`(
            select count(*)::int
            from ${followUps}
            where ${followUps.businessId} = ${inquiries.businessId}
              and ${followUps.inquiryId} = ${inquiries.id}
              and ${followUps.status} = 'pending'
              and ${followUps.deletedAt} is null
          )`,
          nextFollowUpDueAt: sql<Date | null>`(
            select min(${followUps.dueAt})
            from ${followUps}
            where ${followUps.businessId} = ${inquiries.businessId}
              and ${followUps.inquiryId} = ${inquiries.id}
              and ${followUps.status} = 'pending'
              and ${followUps.deletedAt} is null
          )`,
          hasDuplicateFlag: sql<boolean>`exists(
            select 1 from inquiry_duplicates
            where inquiry_duplicates.inquiry_id = ${inquiries.id}
              and inquiry_duplicates.dismissed_at is null
          )`,
          isUnread: sql<boolean>`${inquiries.firstViewedAt} is null`,
          submittedAt: inquiries.submittedAt,
          createdAt: inquiries.createdAt,
        })
        .from(inquiries)
        .leftJoin(
          services,
          eq(inquiries.serviceId, services.id),
        )
        .where(and(...conditions))
        .orderBy(...orderByClause)
        .limit(pageSize)
        .offset(offset),
  );
}

/**
 * Ids of the inquiries matching the current filters, capped at `limit`.
 *
 * The bulk "select all matching filters" affordance needs the whole
 * matching set, but the list route only warms a window of pages around the
 * current one — the client cannot derive the full set from what it holds.
 */
export async function getInquiryIdsMatchingFiltersForBusiness({
  businessId,
  filters,
  limit,
}: GetInquiryListForBusinessInput & {
  limit: number;
}): Promise<string[]> {
  const conditions = getInquiryListConditions({
    businessId,
    filters,
  });
  const submittedAtSort = filters.sort === "oldest" ? asc : desc;
  const createdAtSort = filters.sort === "oldest" ? asc : desc;

  const rows = await db
    .select({ id: inquiries.id })
    .from(inquiries)
    .leftJoin(
      services,
      eq(inquiries.serviceId, services.id),
    )
    .where(and(...conditions))
    .orderBy(
      submittedAtSort(inquiries.submittedAt),
      createdAtSort(inquiries.createdAt),
    )
    .limit(limit);

  return rows.map((row) => row.id);
}
