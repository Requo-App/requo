/** Inquiry creation core: attachments, snapshot normalization, notifications, qualification. */
/**
 * Inquiry creation: the shared submission core (attachments, snapshot
 * normalization, notifications, qualification) and its per-surface
 * wrappers (public, manual, agent, handoff, assistant).
 */
import "server-only";

import { db } from "@/lib/db/client";
import { newEntityId } from "@/lib/ids";
import {
  getBusinessInquiryDetailCacheTags,
  getBusinessInquiryListCacheTags,
  uniqueCacheTags,
} from "@/lib/cache/business-tags";
import {
  activityLogs,
  businesses,
  inquiries,
  inquiryAttachments,
} from "@/lib/db/schema";
import { insertBusinessNotification } from "@/features/notifications/mutations";
import { getObjectStorage } from "@/lib/storage";
import { resolveInquiryAttachmentContentType } from "@/features/inquiries/attachment-content";
import {
  publicInquiryAttachmentBucket,
} from "@/features/inquiries/schemas";
import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { qualifyInquiry } from "./qualification/qualify-inquiry";
import {
  enqueueAiDraftQuoteOnQualify,
  maybeSendInquiryAckEmail,
} from "@/features/inquiries/defaults";

import type {
  CreateInquirySubmissionInput,
  CreatePublicInquirySubmissionResult,
} from "./mutations-shared";

type PreparedAttachment = {
  id: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  storagePath: string;
};

export async function createInquirySubmission({
  business,
  submission,
  actorUserId,
  source,
  activity,
  notifyInAppOnNewInquiry,
  aiAssisted = false,
  escalated = false,
}: CreateInquirySubmissionInput): Promise<CreatePublicInquirySubmissionResult> {
  const inquiryId = newEntityId();
  const activityId = newEntityId();
  const now = new Date();
  const attachmentUpload = submission.attachmentUpload;
  let preparedAttachment: PreparedAttachment | null = null;

  if (attachmentUpload) {
    // The file was uploaded straight to storage before the form was
    // submitted, because a function request body cannot carry it. Confirm
    // the object is really there and use the size storage reports rather
    // than the one the client claimed.
    const storage = getObjectStorage();
    const objectInfo = await storage.head({
      bucket: publicInquiryAttachmentBucket,
      path: attachmentUpload.storagePath,
    });

    if (!objectInfo) {
      throw new Error("Failed to confirm the uploaded inquiry attachment.");
    }

    const observedSize = objectInfo.size;
    const maxAttachmentBytes = submission.maxAttachmentBytes;

    if (
      observedSize <= 0 ||
      observedSize !== attachmentUpload.fileSize ||
      (typeof maxAttachmentBytes === "number" &&
        observedSize > maxAttachmentBytes)
    ) {
      throw new Error("The uploaded inquiry attachment failed validation.");
    }

    const object = await storage.get({
      bucket: publicInquiryAttachmentBucket,
      path: attachmentUpload.storagePath,
    });

    if (object.size !== observedSize) {
      throw new Error("Failed to confirm the uploaded inquiry attachment.");
    }

    const contentType = await resolveInquiryAttachmentContentType(
      object.body,
      attachmentUpload.fileName,
    );

    if (contentType !== attachmentUpload.contentType) {
      throw new Error("The uploaded inquiry attachment failed validation.");
    }

    preparedAttachment = {
      id: newEntityId(),
      // This filename comes from the signed token payload; it is distinct
      // from the sanitized filename in the storage path.
      fileName: attachmentUpload.fileName.slice(0, 255),
      contentType,
      fileSize: observedSize,
      storagePath: attachmentUpload.storagePath,
    };
  }

  try {
    await db.transaction(async (tx) => {
      const serviceName = business.form?.name ?? "General inquiry";
      await tx.insert(inquiries).values({
        id: inquiryId,
        businessId: business.id,
        serviceId: business.form?.id ?? null,
        status: "new",
        subject: serviceName,
        customerName: submission.customerName,
        customerEmail: submission.customerEmail ?? null,
        customerContactMethod: submission.customerContactMethod,
        customerContactHandle: submission.customerContactHandle,
        serviceCategory: null,
        requestedDeadline: submission.requestedDeadline ?? null,
        budgetText: submission.budgetText ?? null,
        details: submission.details,
        submittedFieldSnapshot: submission.submittedFieldSnapshot,
        source,
        aiAssisted,
        escalated,
        quoteRequested: true,
        submittedAt: now,
        createdAt: now,
        updatedAt: now,
      });

      if (preparedAttachment) {
        await tx.insert(inquiryAttachments).values({
          id: preparedAttachment.id,
          businessId: business.id,
          inquiryId,
          fileName: preparedAttachment.fileName,
          contentType: preparedAttachment.contentType,
          fileSize: preparedAttachment.fileSize,
          storagePath: preparedAttachment.storagePath,
          createdAt: now,
          updatedAt: now,
        });
      }

      await tx.insert(activityLogs).values({
        id: activityId,
        businessId: business.id,
        inquiryId,
        actorUserId,
        type: activity.type,
        summary: activity.summary,
        metadata: {
          source,
          businessSlug: business.slug,
          inquiryFormId: business.form?.id ?? null,
          inquiryFormSlug: business.form?.slug ?? null,
          inquiryFormName: business.form?.name ?? null,
          hasAttachment: Boolean(preparedAttachment),
        },
        createdAt: now,
        updatedAt: now,
      });

      const [notificationSettings] = await tx
        .select({
          notifyInAppOnNewInquiry: businesses.notifyInAppOnNewInquiry,
        })
        .from(businesses)
        .where(eq(businesses.id, business.id))
        .limit(1);

      if (notifyInAppOnNewInquiry && notificationSettings?.notifyInAppOnNewInquiry) {
        await insertBusinessNotification(tx, {
          businessId: business.id,
          inquiryId,
          type: "public_inquiry_submitted",
          title: `New inquiry from ${submission.customerName}`,
          summary: `${business.form?.name ?? "General inquiry"} via ${source}`,
          metadata: {
            customerEmail: submission.customerEmail,
            customerName: submission.customerName,
            hasAttachment: Boolean(preparedAttachment),
            inquiryFormId: business.form?.id ?? null,
            inquiryFormName: business.form?.name ?? null,
            inquiryFormSlug: business.form?.slug ?? null,
          },
          now,
        });
      }
    });
  } catch (error) {
    throw error;
  }

  // Invalidate the cached inquiry list and detail so a lead created here is
  // visible without waiting for the cache window to lapse. This lives in
  // the mutation (not only in the callers) because the Agent and Assistant
  // write paths would otherwise leave the dashboard showing a stale list.
  //
  // `revalidateTag` (not `updateTag`): this mutation also runs from a route
  // handler, where `updateTag` is unsupported.
  for (const tag of uniqueCacheTags([
    ...getBusinessInquiryListCacheTags(business.id),
    ...getBusinessInquiryDetailCacheTags(business.id, inquiryId),
  ])) {
    revalidateTag(tag, "max");
  }

  // Notify the customer via email (in-app owner notification is handled above).
  void maybeSendInquiryAckEmail({
    businessId: business.id,
    inquiryId,
    customerEmail: submission.customerEmail,
    customerName: submission.customerName,
    serviceName: business.form?.name ?? "General inquiry",
    details: submission.details,
  }).catch((error) => {
    console.error("[inquiry.received] Failed to send acknowledgment email.", error);
  });

  // Run qualification after the transaction commits.
  // Wrapped in try/catch so failures never block inquiry creation.
  try {
    await qualifyInquiry({
      inquiryId,
      businessId: business.id,
      inquiry: {
        customerName: submission.customerName,
        customerEmail: submission.customerEmail ?? null,
        requestedDeadline: submission.requestedDeadline ?? null,
        budgetText: submission.budgetText ?? null,
        details: submission.details,
        subject: business.form?.name ?? "",
        submittedAt: now,
      },
    });

    // Queue the AI draft-quote default after successful qualification
    void enqueueAiDraftQuoteOnQualify({
      businessId: business.id,
      inquiryId,
      qualifiedAt: now.toISOString(),
    }).catch((error) => {
      console.error("[inquiry.qualified] Failed to queue AI draft quote.", error);
    });
  } catch (error) {
    console.error("Inquiry qualification failed:", error);
    // Inquiry is still created successfully
  }

  return {
    inquiryId,
    attachmentName: preparedAttachment?.fileName ?? null,
  };
}

