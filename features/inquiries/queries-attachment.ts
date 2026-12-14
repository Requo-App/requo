/** Single attachment lookup for downloads, tenant-scoped. */
import "server-only";

import {
  and,
  eq,
  isNull,
} from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  inquiries,
  inquiryAttachments,
  } from "@/lib/db/schema";

type GetInquiryAttachmentForBusinessInput = {
  businessId: string;
  inquiryId: string;
  attachmentId: string;
};

export async function getInquiryAttachmentForBusiness({
  businessId,
  inquiryId,
  attachmentId,
}: GetInquiryAttachmentForBusinessInput) {
  const [attachment] = await db
    .select({
      id: inquiryAttachments.id,
      fileName: inquiryAttachments.fileName,
      storagePath: inquiryAttachments.storagePath,
      contentType: inquiryAttachments.contentType,
    })
    .from(inquiryAttachments)
    .innerJoin(
      inquiries,
      and(
        eq(inquiryAttachments.inquiryId, inquiries.id),
        eq(inquiryAttachments.businessId, inquiries.businessId),
      ),
    )
    .where(
      and(
        eq(inquiryAttachments.id, attachmentId),
        eq(inquiryAttachments.inquiryId, inquiryId),
        eq(inquiryAttachments.businessId, businessId),
        eq(inquiries.id, inquiryId),
        eq(inquiries.businessId, businessId),
        // A deleted inquiry keeps its rows for audit, but its customer
        // uploads must not stay downloadable.
        isNull(inquiries.deletedAt),
      ),
    )
    .limit(1);

  return attachment ?? null;
}

