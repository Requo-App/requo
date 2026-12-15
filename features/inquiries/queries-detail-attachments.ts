/** Inquiry detail attachments slice. */
/**
 * Inquiry detail slices (core, attachments, notes, activities, related
 * quotes), intake gaps, and editor service option lookups.
 */
import "server-only";

import {
  and,
  desc,
  eq,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import {
  getEffectiveInquiryStatus as effectiveInquiryStatus,
  getInquiryRecordState as inquiryRecordState,
} from "@/features/inquiries/status-sql";

export const getEffectiveInquiryStatus = effectiveInquiryStatus;
export const getInquiryRecordState = inquiryRecordState;
import {
  getBusinessInquiryDetailCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { db } from "@/lib/db/client";
import {
  inquiryAttachments,
  } from "@/lib/db/schema";
import type {
  DashboardInquiryAttachment,
} from "@/features/inquiries/types";

import type { GetInquiryDetailForBusinessInput } from "./queries-detail-core";

export async function getCachedInquiryAttachments({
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
