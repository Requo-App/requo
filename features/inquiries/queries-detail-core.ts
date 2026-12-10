/** Inquiry detail core slice: the cached whole-record core query. */
/**
 * Inquiry detail slices (core, attachments, notes, activities, related
 * quotes), intake gaps, and editor service option lookups.
 */
import "server-only";

import {
  and,
  eq,
  isNull,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import {
  getNormalizedInquirySubmittedFieldSnapshot,
} from "@/features/inquiries/form-config";
import {
  getEffectiveInquiryStatus as effectiveInquiryStatus,
  getInquiryRecordState as inquiryRecordState,
} from "@/features/inquiries/status-sql";

export const getEffectiveInquiryStatus = effectiveInquiryStatus;
export const getInquiryRecordState = inquiryRecordState;
import { normalizeBusinessType } from "@/features/inquiries/business-types";
import {
  getBusinessInquiryDetailCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { db } from "@/lib/db/client";
import {
  inquiries,
  services,
  } from "@/lib/db/schema";
import type {
  DashboardInquiryDetailCore,
} from "@/features/inquiries/types";

export type GetInquiryDetailForBusinessInput = {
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

export async function getCachedInquiryDetailCore({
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
