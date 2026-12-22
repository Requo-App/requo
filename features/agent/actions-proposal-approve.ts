"use server";

import { loadSessionByToken } from "@/features/agent/session-service";
import { assertPublicActionRateLimit } from "@/lib/public-action-rate-limit";
import {
  createInquiryParamsSchema,
  normalizeRequestedDeadline,
} from "@/features/agent/schemas";
import { hashTokenScope } from "./actions-shared";
import {
  consumeAgentProposalForApproval,
  type ConsumeOutcome,
} from "./actions-proposal-consume";
import { submitApprovedAgentProposal } from "./actions-proposal-submit";
import { completeApprovedAgentProposal } from "./actions-proposal-complete";

/** Agent proposal approval action (proposal to Inquiry). */

export type ApproveProposalResult =
  | { success: true; inquiryId: string }
  | { success: false; error: string };

/**
 * Approve a staged Proposed Inquiry (visitor authorised by session token).
 *
 * The only path from proposal to Inquiry: a row-locked read-modify-write that
 * consumes the proposal exactly once, so a double-click or replayed request
 * cannot produce two Inquiries. The Inquiry is created through the existing
 * Agent submission path, so notifications, activity and follow-up behaviour
 * match a form submission.
 *
 * If the plan or Agent toggle lapsed between proposal and approval, the staged
 * proposal is still honoured — Inquiry intake was never gated. Further model
 * work stays refused (the chat boundary), but the lead is not lost. The lapse
 * is logged and both entitlement checks are re-run here.
 *
 * Error messages deliberately avoid the phrases the customer client treats as
 * a dead session ("Invalid or expired session", "not enabled",
 * "not available on this plan") — an approval failure must not throw the
 * visitor out of their own conversation.
 */
export async function approveAgentProposalAction({
  sessionToken,
  values,
  proposalId,
}: {
  sessionToken: string;
  values: unknown;
  proposalId?: string;
}): Promise<ApproveProposalResult> {
  const parsedValues = createInquiryParamsSchema.safeParse(values);
  if (!parsedValues.success) {
    const first = parsedValues.error.issues[0];
    return {
      success: false,
      error: first?.message ?? "Please review the highlighted fields.",
    };
  }

  // The card collects the deadline as free text (e.g. "Dec 29" from the
  // chat) but inquiries store a DATE — normalize here, at the trust
  // boundary, so an unparseable optional deadline drops instead of
  // failing the whole submission.
  const normalizedValues = {
    ...parsedValues.data,
    requestedDeadline: normalizeRequestedDeadline(
      parsedValues.data.requestedDeadline,
    ),
  };

  const allowed = await assertPublicActionRateLimit({
    action: "public-inquiry-submit",
    scope: hashTokenScope("agent-approve", sessionToken),
    limit: 20,
    windowMs: 60 * 60 * 1000,
  });
  if (!allowed) {
    return {
      success: false,
      error: "Too many attempts. Please wait a moment before trying again.",
    };
  }

  const sessionData = await loadSessionByToken(sessionToken);
  if (!sessionData) {
    return {
      success: false,
      error: "That conversation could not be found. Please start a new one.",
    };
  }

  const sessionId = sessionData.id;

  // Consume the pending proposal exactly once under a row lock.
  let consume: ConsumeOutcome;
  try {
    consume = await consumeAgentProposalForApproval({
      sessionToken,
      values: normalizedValues,
      proposalId,
    });
  } catch (error) {
    console.error("[agent] Failed to consume proposal.", error);
    return {
      success: false,
      error: "Could not send that inquiry. Please try again.",
    };
  }

  if (consume.kind === "gone") {
    return {
      success: false,
      error: "That conversation could not be found. Please start a new one.",
    };
  }
  if (consume.kind === "already") {
    return { success: true, inquiryId: consume.inquiryId };
  }
  if (consume.kind === "sending") {
    return {
      success: false,
      error: "That inquiry is already being sent. Please wait a moment.",
    };
  }
  if (consume.kind === "missing") {
    return {
      success: false,
      error:
        "That proposal is no longer available. Please continue the conversation for a new one.",
    };
  }

  const submitted = await submitApprovedAgentProposal({
    sessionId,
    proposal: consume.proposal,
    businessId: consume.businessId,
  });
  if (!submitted.success) {
    return submitted;
  }

  await completeApprovedAgentProposal({
    sessionId,
    proposal: consume.proposal,
    inquiryId: submitted.inquiryId,
  });

  return { success: true, inquiryId: submitted.inquiryId };
}
