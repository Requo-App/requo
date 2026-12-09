/**
 * Inquiry detail slices (core, attachments, notes, activities, related
 * quotes), intake gaps, and editor service option lookups.
 */
import "server-only";

import {
  and,
  asc,
  desc,
  eq,
  isNull,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import {
  getNormalizedInquiryFormConfig,
  getNormalizedInquirySubmittedFieldSnapshot,
  requireCriticalInquiryFields,
} from "@/features/inquiries/form-config";
import {
  getCriticalIntakeFieldLabelsForBusiness,
  listCriticalIntakeGaps,
} from "@/features/businesses/intake-bindings";
import {
  getEffectiveInquiryStatus as effectiveInquiryStatus,
  getInquiryRecordState as inquiryRecordState,
} from "@/features/inquiries/status-sql";

export const getEffectiveInquiryStatus = effectiveInquiryStatus;
export const getInquiryRecordState = inquiryRecordState;
import {
  resolveInquiryFormConfigForPlan,
} from "@/features/inquiries/plan-rules";
import { normalizeBusinessType } from "@/features/inquiries/business-types";
import {
  getBusinessInquiryDetailCacheTags,
  getServiceCacheTags,
  getServicesCacheTags,
  getBusinessPackCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { getCachedEffectivePlanForBusiness } from "@/lib/billing/subscription-service";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  inquiries,
  inquiryAttachments,
  inquiryNotes,
  quotes,
  user,
  services,
  } from "@/lib/db/schema";
import type {
  DashboardInquiryActivity,
  DashboardInquiryAttachment,
  DashboardInquiryDetail,
  DashboardInquiryDetailCore,
  DashboardInquiryNote,
  DashboardInquiryRelatedQuotes,
  InquiryEditorService,
} from "@/features/inquiries/types";

type GetInquiryDetailForBusinessInput = {
  businessId: string;
  inquiryId: string;
};

/**
 * Core slice of the inquiry detail: the inquiry row plus its intake form.
 *
 * Split out of `getInquiryDetailForBusiness` so the detail page can paint
 * the header and the core sections from one indexed lookup while the
 * attachment, note, activity, and related-quote feeds stream behind their
 * own boundaries. Shares `getBusinessInquiryDetailCacheTags` with the
 * aggregate, so every existing inquiry mutation still invalidates it.
 */
async function getCachedInquiryDetailCore({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryDetailCore | null> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInquiryDetailCacheTags(businessId, inquiryId));

  const [inquiry] = await db
    .select({
      id: inquiries.id,
      businessId: inquiries.businessId,
      serviceId: inquiries.serviceId,
      serviceName: services.name,
      serviceSlug: services.slug,
      serviceBusinessType: services.businessType,
      customerName: inquiries.customerName,
      customerEmail: inquiries.customerEmail,
      customerContactMethod: inquiries.customerContactMethod,
      customerContactHandle: inquiries.customerContactHandle,
      serviceCategory: inquiries.serviceCategory,
      requestedDeadline: inquiries.requestedDeadline,
      budgetText: inquiries.budgetText,
      subject: inquiries.subject,
      details: inquiries.details,
      source: inquiries.source,
      status: getEffectiveInquiryStatus,
      recordState: getInquiryRecordState,
      archivedAt: inquiries.archivedAt,
      escalated: inquiries.escalated,
      firstViewedAt: inquiries.firstViewedAt,
      submittedAt: inquiries.submittedAt,
      createdAt: inquiries.createdAt,
      submittedFieldSnapshot: inquiries.submittedFieldSnapshot,
    })
    .from(inquiries)
    .leftJoin(
      services,
      eq(inquiries.serviceId, services.id),
    )
    .where(
      and(
        eq(inquiries.id, inquiryId),
        eq(inquiries.businessId, businessId),
        isNull(inquiries.deletedAt),
      ),
    )
    .limit(1);

  if (!inquiry) {
    return null;
  }

  const serviceBusinessType = normalizeBusinessType(
    inquiry.serviceBusinessType ?? "general_project_services",
  );

  return {
    ...inquiry,
    serviceBusinessType,
    submittedFieldSnapshot: getNormalizedInquirySubmittedFieldSnapshot(
      inquiry.submittedFieldSnapshot,
    ),
  };
}

async function getCachedInquiryAttachments({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryAttachment[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInquiryDetailCacheTags(businessId, inquiryId));

  return db
    .select({
      id: inquiryAttachments.id,
      fileName: inquiryAttachments.fileName,
      contentType: inquiryAttachments.contentType,
      fileSize: inquiryAttachments.fileSize,
      createdAt: inquiryAttachments.createdAt,
    })
    .from(inquiryAttachments)
    .where(
      and(
        eq(inquiryAttachments.businessId, businessId),
        eq(inquiryAttachments.inquiryId, inquiryId),
      ),
    )
    .orderBy(desc(inquiryAttachments.createdAt));
}

async function getCachedInquiryNotes({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryNote[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInquiryDetailCacheTags(businessId, inquiryId));

  return db
    .select({
      id: inquiryNotes.id,
      body: inquiryNotes.body,
      createdAt: inquiryNotes.createdAt,
      authorName: user.name,
      authorEmail: user.email,
    })
    .from(inquiryNotes)
    .leftJoin(user, eq(inquiryNotes.authorUserId, user.id))
    .where(
      and(
        eq(inquiryNotes.businessId, businessId),
        eq(inquiryNotes.inquiryId, inquiryId),
      ),
    )
    .orderBy(desc(inquiryNotes.createdAt));
}

async function getCachedInquiryActivities({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryActivity[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInquiryDetailCacheTags(businessId, inquiryId));

  return db
    .select({
      id: activityLogs.id,
      type: activityLogs.type,
      summary: activityLogs.summary,
      createdAt: activityLogs.createdAt,
      actorName: user.name,
    })
    .from(activityLogs)
    .leftJoin(user, eq(activityLogs.actorUserId, user.id))
    .where(
      and(
        eq(activityLogs.businessId, businessId),
        eq(activityLogs.inquiryId, inquiryId),
      ),
    )
    .orderBy(desc(activityLogs.createdAt));
}

async function getCachedInquiryRelatedQuotes({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryRelatedQuotes | null> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInquiryDetailCacheTags(businessId, inquiryId));

  const relatedQuoteRows = await db
    .select({
      id: quotes.id,
      status: quotes.status,
      quoteNumber: quotes.quoteNumber,
      totalInCents: quotes.totalInCents,
      createdAt: quotes.createdAt,
    })
    .from(quotes)
    .where(
      and(
        eq(quotes.businessId, businessId),
        eq(quotes.inquiryId, inquiryId),
        isNull(quotes.deletedAt),
      ),
    )
    .orderBy(desc(quotes.createdAt));

  return relatedQuoteRows.length
    ? {
        latest: relatedQuoteRows[0],
        all: relatedQuoteRows,
        count: relatedQuoteRows.length,
      }
    : null;
}

/**
 * Whole-record inquiry payload.
 *
 * Composes the staged slices below so the print page, the export route,
 * and the integration tests keep resolving one record in a single call.
 */
export async function getInquiryDetailForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryDetail | null> {
  const [core, attachments, notes, activities, relatedQuotes] =
    await Promise.all([
      getCachedInquiryDetailCore({ businessId, inquiryId }),
      getCachedInquiryAttachments({ businessId, inquiryId }),
      getCachedInquiryNotes({ businessId, inquiryId }),
      getCachedInquiryActivities({ businessId, inquiryId }),
      getCachedInquiryRelatedQuotes({ businessId, inquiryId }),
    ]);

  if (!core) {
    return null;
  }

  return {
    ...core,
    attachments,
    notes,
    activities,
    relatedQuotes,
  };
}

/** Core slice, for the inquiry detail page's own Suspense regions. */
export async function getInquiryDetailCoreForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryDetailCore | null> {
  return getCachedInquiryDetailCore({ businessId, inquiryId });
}

/** Attachment metadata, for the inquiry detail page's attachments region. */
export async function getInquiryAttachmentsForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryAttachment[]> {
  return getCachedInquiryAttachments({ businessId, inquiryId });
}

/** Owner notes, for the inquiry detail page's notes region. */
export async function getInquiryNotesForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryNote[]> {
  return getCachedInquiryNotes({ businessId, inquiryId });
}

/** Activity log, for the inquiry detail page's activity region. */
export async function getInquiryActivitiesForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryActivity[]> {
  return getCachedInquiryActivities({ businessId, inquiryId });
}

/** Related quotes, for the inquiry detail page's related-quotes region. */
export async function getInquiryRelatedQuotesForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput): Promise<DashboardInquiryRelatedQuotes | null> {
  return getCachedInquiryRelatedQuotes({ businessId, inquiryId });
}

/**
 * Missing critical intake answers for an older inquiry. Historical form
 * versions could omit a field that the active recipe now requires; the owner
 * collects the value here rather than recreating the inquiry.
 */
export async function getInquiryIntakeGapsForBusiness({
  businessId,
  inquiryId,
}: GetInquiryDetailForBusinessInput) {
  return listCriticalIntakeGaps({ businessId, inquiryId });
}

export async function getServiceOptionsForBusiness(
  businessId: string,
) {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(
    ...getServicesCacheTags(businessId),
    ...getBusinessPackCacheTags(businessId),
  );

  return db
    .select({
      id: services.id,
      name: services.name,
      slug: services.slug,
      isDefault: services.isDefault,
      archivedAt: services.archivedAt,
    })
    .from(services)
    .where(eq(services.businessId, businessId))
    .orderBy(desc(services.isDefault), asc(services.name));
}

export async function getInquiryEditorServicesForBusiness(
  businessId: string,
): Promise<InquiryEditorService[]> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(
    ...getServicesCacheTags(businessId),
    ...getBusinessPackCacheTags(businessId),
  );

  const serviceRows = await db
    .select({
      id: services.id,
      name: services.name,
      slug: services.slug,
      businessType: services.businessType,
      isDefault: services.isDefault,
      publicInquiryEnabled: services.publicInquiryEnabled,
      inquiryFormConfig: services.inquiryFormConfig,
    })
    .from(services)
    .where(
      and(
        eq(services.businessId, businessId),
        isNull(services.archivedAt),
      ),
    )
    .orderBy(desc(services.isDefault), asc(services.name));

  // Same plan source as the public inquiry path — the authoritative
  // subscription, not the denormalized `businesses.plan` read cache.
  const effectivePlan = await getCachedEffectivePlanForBusiness(businessId);
  const businessType = normalizeBusinessType(serviceRows[0]?.businessType);
  const criticalLabels = await getCriticalIntakeFieldLabelsForBusiness({
    businessId,
    businessType,
  });

  return serviceRows.map((service) => {
    const businessType = normalizeBusinessType(service.businessType);

    return {
      id: service.id,
      name: service.name,
      slug: service.slug,
      businessType,
      isDefault: service.isDefault,
      publicInquiryEnabled: service.publicInquiryEnabled,
      inquiryFormConfig: requireCriticalInquiryFields(
        resolveInquiryFormConfigForPlan(
          getNormalizedInquiryFormConfig(service.inquiryFormConfig, {
            businessType,
          }),
          effectivePlan,
        ),
        criticalLabels,
      ),
    } satisfies InquiryEditorService;
  });
}

export async function getInquiryEditorServiceForBusiness({
  businessId,
  serviceSlug,
}: {
  businessId: string;
  serviceSlug: string;
}): Promise<InquiryEditorService | null> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(
    ...getServicesCacheTags(businessId),
    ...getServiceCacheTags(businessId, serviceSlug),
    ...getBusinessPackCacheTags(businessId),
  );

  const [service] = await db
    .select({
      id: services.id,
      name: services.name,
      slug: services.slug,
      businessType: services.businessType,
      isDefault: services.isDefault,
      publicInquiryEnabled: services.publicInquiryEnabled,
      inquiryFormConfig: services.inquiryFormConfig,
    })
    .from(services)
    .where(
      and(
        eq(services.businessId, businessId),
        eq(services.slug, serviceSlug),
        isNull(services.archivedAt),
      ),
    )
    .limit(1);

  if (!service) {
    return null;
  }

  const businessType = normalizeBusinessType(service.businessType);

  // Same plan source as the public inquiry path — the authoritative
  // subscription, not the denormalized `businesses.plan` read cache.
  const effectivePlan = await getCachedEffectivePlanForBusiness(businessId);
  const criticalLabels = await getCriticalIntakeFieldLabelsForBusiness({
    businessId,
    businessType,
  });

  return {
    id: service.id,
    name: service.name,
    slug: service.slug,
    businessType,
    isDefault: service.isDefault,
    publicInquiryEnabled: service.publicInquiryEnabled,
    inquiryFormConfig: requireCriticalInquiryFields(
      resolveInquiryFormConfigForPlan(
        getNormalizedInquiryFormConfig(service.inquiryFormConfig, {
          businessType,
        }),
        effectivePlan,
      ),
      criticalLabels,
    ),
  } satisfies InquiryEditorService;
}

