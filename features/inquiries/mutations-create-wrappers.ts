/** Per-surface inquiry creation wrappers over the shared core. */
/**
 * Inquiry creation: the shared submission core (attachments, snapshot
 * normalization, notifications, qualification) and its per-surface
 * wrappers (public, manual, agent, handoff, assistant).
 */
import "server-only";

import { db } from "@/lib/db/client";
import {
  agentSessions,
} from "@/lib/db/schema";
import {
  type PublicInquirySubmissionInput,
} from "@/features/inquiries/schemas";
import type {
  InquirySourceValue,
} from "@/features/inquiries/types";
import { inquirySources } from "@/features/inquiries/types";
import { and, eq } from "drizzle-orm";

import type {
  CreatePublicInquirySubmissionResult,
  InquirySubmissionBusinessRef,
} from "./mutations-shared";
import { createInquirySubmission } from "./mutations-create-core";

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

