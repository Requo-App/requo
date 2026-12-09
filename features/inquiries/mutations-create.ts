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
  agentSessions,
  businesses,
  inquiries,
  inquiryAttachments,
} from "@/lib/db/schema";
import { insertBusinessNotification } from "@/features/notifications/mutations";
import { getObjectStorage } from "@/lib/storage";
import { resolveInquiryAttachmentContentType } from "@/features/inquiries/attachment-content";
import {
  publicInquiryAttachmentBucket,
  type PublicInquirySubmissionInput,
} from "@/features/inquiries/schemas";
import type {
  InquirySourceValue,
} from "@/features/inquiries/types";
import { inquirySources } from "@/features/inquiries/types";
import { and, eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { qualifyInquiry } from "./qualification/qualify-inquiry";
import {
  enqueueAiDraftQuoteOnQualify,
  maybeSendInquiryAckEmail,
} from "@/features/inquiries/defaults";

import type {
  CreateInquirySubmissionInput,
  CreatePublicInquirySubmissionResult,
  InquirySubmissionBusinessRef,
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

export async function createPublicInquirySubmission({
  business,
  submission,
}: {
  business: InquirySubmissionBusinessRef;
  submission: PublicInquirySubmissionInput;
}): Promise<CreatePublicInquirySubmissionResult> {
  return createInquirySubmission({
    business,
    submission,
    actorUserId: null,
    source: inquirySources.serviceForm,
    activity: {
      type: "inquiry.submitted_public",
      summary: "Inquiry submitted through the service form.",
    },
    notifyInAppOnNewInquiry: true,
  });
}

export async function createManualInquirySubmission({
  business,
  submission,
  actorUserId,
  source = inquirySources.manual,
}: {
  business: InquirySubmissionBusinessRef;
  submission: PublicInquirySubmissionInput;
  actorUserId: string;
  source?: InquirySourceValue;
}): Promise<CreatePublicInquirySubmissionResult> {
  return createInquirySubmission({
    business,
    submission,
    actorUserId,
    source,
    activity: {
      type: "inquiry.created_manual",
      summary: "Inquiry created manually from the dashboard.",
    },
    notifyInAppOnNewInquiry: false,
  });
}

/**
 * Shared submission path for the customer-facing Agent surface.
 *
 * Preserves Agent attribution (`source: "ai_assistant"`, `aiAssisted: true`) while
 * reusing intake behaviour (form linkage, activity, notifications,
 * acknowledgement email, qualification) identically to the public path.
 */
export async function createAgentInquirySubmission({
  business,
  submission,
  sessionId,
}: {
  business: InquirySubmissionBusinessRef;
  submission: PublicInquirySubmissionInput;
  sessionId?: string;
}): Promise<CreatePublicInquirySubmissionResult> {
  const result = await createInquirySubmission({
    business,
    submission,
    actorUserId: null,
    source: inquirySources.agent,
    activity: {
      type: "inquiry.submitted_ai_agent",
      summary: "Inquiry submitted through Agent conversation.",
    },
    notifyInAppOnNewInquiry: true,
    aiAssisted: true,
  });

  if (sessionId) {
    // Attribute the originating session without blocking on failure.
    try {
      const [current] = await db
        .select()
        .from(agentSessions)
        .where(
          and(
            eq(agentSessions.id, sessionId),
            eq(agentSessions.businessId, business.id),
          ),
        )
        .limit(1);
      const existingMetadata =
        (current?.metadata as Record<string, unknown> | null) ?? {};
      const createdInquiryIds = Array.isArray(
        (existingMetadata as { createdInquiryIds?: unknown }).createdInquiryIds,
      )
        ? [
            ...(existingMetadata as { createdInquiryIds: string[] })
              .createdInquiryIds,
          ]
        : [];
      await db
        .update(agentSessions)
        .set({
          inquiryId: result.inquiryId,
          metadata: {
            ...existingMetadata,
            lastCreatedInquiryId: result.inquiryId,
            createdInquiryIds: [...createdInquiryIds, result.inquiryId],
          },
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(agentSessions.id, sessionId),
            eq(agentSessions.businessId, business.id),
          ),
        );
    } catch (error) {
      console.error("[inquiries] Failed to link agent session.", error);
    }
  }

  return result;
}

/**
 * Shared submission path for Agent escalation to a human.
 *
 * Files an Inquiry carrying the details the customer actually provided and
 * flags it for the inbox escalated queue.
 */
export async function createAgentHandoffSubmission({
  business,
  submission,
  sessionId,
}: {
  business: InquirySubmissionBusinessRef;
  submission: PublicInquirySubmissionInput;
  sessionId?: string;
}): Promise<CreatePublicInquirySubmissionResult> {
  const result = await createInquirySubmission({
    business,
    submission,
    actorUserId: null,
    source: inquirySources.agent,
    activity: {
      type: "inquiry.submitted_ai_agent",
      summary: "Customer escalated to a human from the Agent conversation.",
    },
    notifyInAppOnNewInquiry: true,
    aiAssisted: true,
    escalated: true,
  });

  if (sessionId) {
    try {
      await db
        .update(agentSessions)
        .set({
          inquiryId: result.inquiryId,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(agentSessions.id, sessionId),
            eq(agentSessions.businessId, business.id),
          ),
        );
    } catch (error) {
      console.error("[inquiries] Failed to link handoff session.", error);
    }
  }

  return result;
}

/**
 * Shared submission path for the owner-facing Assistant surface.
 *
 * Same intake behaviour as a manual dashboard creation, attributed as
 * AI-assisted and to the acting member.
 */
export async function createAssistantInquirySubmission({
  business,
  submission,
  actorUserId,
}: {
  business: InquirySubmissionBusinessRef;
  submission: PublicInquirySubmissionInput;
  actorUserId: string;
}): Promise<CreatePublicInquirySubmissionResult> {
  return createInquirySubmission({
    business,
    submission,
    actorUserId,
    // The Assistant is an AI surface, so the record is attributed to the
    // Assistant source — not to "manual", which the dashboard and the
    // CSV export both read.
    source: inquirySources.agent,
    activity: {
      type: "inquiry.submitted_ai_agent",
      summary: "Inquiry created by the business Assistant.",
    },
    notifyInAppOnNewInquiry: false,
    aiAssisted: true,
  });
}

