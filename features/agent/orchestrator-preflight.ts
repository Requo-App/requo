import "server-only";

import {
  computeUsageWeight,
  releaseUsageReservation,
  reserveUsage,
  settleUsageReservation,
} from "@/lib/ai/usage-limiter";
import {
  checkAgentFileUploadLimit,
  checkAgentMessageLimit,
  checkAgentSessionLimit,
} from "@/lib/ai/conversation-limits";
import {
  AGENT_ATTACHMENT_MAX_CHARS_PER_TURN,
  AGENT_ATTACHMENT_MAX_FILES_PER_TURN,
  ATTACHMENT_METADATA_KEY,
  ChatAttachmentError,
  processChatAttachments,
  type RawChatAttachment,
} from "@/lib/ai/chat-attachments";
import { sanitizeAiInput } from "@/lib/ai/input-sanitizer";
import { logError } from "@/lib/observability/logger";
import { hasFeatureAccess } from "@/lib/plans/entitlements";
import { getEffectivePlanForBusiness } from "@/lib/billing/subscription-service";
import { agentConfigSchema } from "@/features/agent/schemas";
import {
  loadSessionByToken,
  updateSessionState,
  advanceQualificationFromMessage,
} from "@/features/agent/session-service";
import {
  addAgentMessage,
  countSessionMessages,
  hasAgentMessageWithClientId,
} from "@/features/agent/message-service";
import type {
  QualificationState,
  SessionMetadata,
} from "@/features/agent/types";
import { AGENT_SYSTEM_USER_ID } from "./orchestrator-shared";

/** Session admission: load session, re-resolve plan, enforce session
 * allowance, and reserve (not just read) the turn's usage credit. */
export async function loadAgentSessionContext(sessionToken: string) {
  // Load session and business context (includes the stored agent config)
  const sessionData = await loadSessionByToken(sessionToken);

  if (!sessionData) {
    throw new Error("Invalid or expired session");
  }

  if (!sessionData.business.agentEnabled) {
    throw new Error("Agent is not enabled for this business");
  }

  // Resolve the effective plan from the subscription row rather than the
  // denormalized `businesses.plan` cache. The cache is only rewritten on
  // webhook/service writes and by the daily expiry cron, so a time-based
  // grace or cancellation cutoff can otherwise lag by up to a day.
  const effectivePlan = await getEffectivePlanForBusiness(
    sessionData.business.id,
  );

  // Plan is re-checked here as well as at the request boundary, so a
  // downgrade takes effect on an in-flight session rather than persisting
  // until expiry.
  if (!hasFeatureAccess(effectivePlan, "agent")) {
    throw new Error("Agent is not available on this plan");
  }

  // Empty sessions do not consume a session allowance until their first turn.
  if (await countSessionMessages(sessionData.id) === 0) {
    const sessionLimit = await checkAgentSessionLimit({
      businessId: sessionData.business.id,
      plan: effectivePlan,
    });
    if (!sessionLimit.allowed) {
      throw new Error(`SESSION_LIMIT_EXCEEDED: ${sessionLimit.message}`);
    }
  }

  // Hard usage quota check — block requests that exceed the plan's monthly
  // allowance. The credit is reserved (not merely read): a cached read let
  // every concurrent request pass the same stale total.
  const quotaResult = await reserveUsage({
    userId: AGENT_SYSTEM_USER_ID,
    businessId: sessionData.business.id,
    taskType: "agent_conversation",
    plan: effectivePlan,
  });

  if (!quotaResult.allowed) {
    throw new Error(`QUOTA_EXCEEDED: ${quotaResult.message}`);
  }

  const usageReservation = quotaResult.reservation;
  let usageSettled = false;

  /** Release the reserved credit when the turn produced no billable usage. */
  const releaseUsage = async () => {
    if (usageSettled) return;
    usageSettled = true;
    try {
      await releaseUsageReservation(usageReservation);
    } catch (releaseError) {
      logError("agent.credit.release_failed", releaseError, {
        taskType: "agent_conversation",
      });
    }
  };

  /** Charge the reserved credit with what the turn actually spent. */
  const settleUsage = async (inputTokens: number, outputTokens: number) => {
    if (usageSettled) return;
    usageSettled = true;
    try {
      await settleUsageReservation(
        usageReservation,
        computeUsageWeight("agent_conversation", { inputTokens, outputTokens }),
      );
    } catch (settleError) {
      logError("agent.credit.settle_failed", settleError, {
        taskType: "agent_conversation",
      });
    }
  };

  return { effectivePlan, releaseUsage, sessionData, settleUsage };
}

/** Turn preparation: limits, sanitisation, attachment parsing, user-message
 * persistence, qualification advance, and card-edit merge. Throws the same
 * coded errors as the inline version; callers release the reservation. */
export async function prepareAgentTurn({
  attachments,
  clientMessageId,
  effectivePlan,
  proposedInquiryValues,
  sessionData,
  uiMessages,
  userMessage,
}: {
  attachments: RawChatAttachment[];
  clientMessageId?: string | null;
  effectivePlan: Awaited<ReturnType<typeof getEffectivePlanForBusiness>>;
  proposedInquiryValues?: Record<string, unknown>;
  sessionData: NonNullable<Awaited<ReturnType<typeof loadSessionByToken>>>;
  uiMessages?: Array<{ role: string; content: string }>;
  userMessage?: string;
}) {
  const { id: sessionId, state, metadata } = sessionData;
  const { business } = sessionData;

    // Per-session lifetime message ceiling.
    const messageLimit = await checkAgentMessageLimit({ sessionId });
    if (!messageLimit.allowed) {
      throw new Error(`SESSION_LIMIT_EXCEEDED: ${messageLimit.message}`);
    }

    // Daily file-upload bucket per business (across visitors) — checked before
    // parsing so a capped business pays for neither extraction nor tokens.
    // Text-only turns skip it.
    if (attachments.length > 0) {
      const uploadResult = await checkAgentFileUploadLimit({
        businessId: business.id,
        plan: effectivePlan,
      });
      if (!uploadResult.allowed) {
        throw new Error(`UPLOAD_LIMIT_EXCEEDED: ${uploadResult.message}`);
      }
    }

    const qualificationState = state as QualificationState;
    const configResult = agentConfigSchema.safeParse(
      business.agentConfig ?? null,
    );
    const config = configResult.success ? configResult.data : undefined;
    const sessionMetadata = metadata as SessionMetadata;

    // Resolve the latest user turn (UI transport or legacy content field).
    const latestFromUi = uiMessages ? [...uiMessages].reverse().find((m) => m.role === "user") : undefined;
    const rawUserMessage = (userMessage ?? latestFromUi?.content ?? "").trim();
    if (!rawUserMessage) {
      throw new Error("A user message is required.");
    }

    // Track search attempts for handoff trigger
    const searchAttempts = sessionMetadata.searchAttempts ?? 0;

    // Mitigate prompt injection before untrusted input reaches a model with tools.
    const sanitized = await sanitizeAiInput(rawUserMessage, `agent:${sessionId}`);
    if (sanitized.status === "rejected" || sanitized.status === "locked") {
      throw new Error(
        "INPUT_REJECTED: That message can't be processed. Please rephrase, or use the inquiry form.",
      );
    }
    const safeUserMessage = sanitized.output || rawUserMessage;

    // Ephemeral attachments: parse to text for this turn only. Failures throw
    // ATTACHMENT_REJECTED (mapped to a 400) before anything is persisted.
    let attachmentBlock = "";
    let attachmentCount = 0;
    if (attachments.length > 0) {
      try {
        const processed = await processChatAttachments({
          files: attachments,
          maxFiles: AGENT_ATTACHMENT_MAX_FILES_PER_TURN,
          maxCharsPerTurn: AGENT_ATTACHMENT_MAX_CHARS_PER_TURN,
        });
        attachmentBlock = processed.block;
        attachmentCount = processed.fileCount;
      } catch (error) {
        if (error instanceof ChatAttachmentError) {
          throw new Error(`ATTACHMENT_REJECTED: ${error.message}`);
        }
        throw error;
      }
    }
    // The parsed attachment text is untrusted content too: it reaches a model
    // that holds tools, so it is sanitised before it is concatenated.
    if (attachmentBlock) {
      const attachmentSanitization = await sanitizeAiInput(
        attachmentBlock,
        `agent:${sessionId}`,
      );
      if (
        attachmentSanitization.status === "rejected" ||
        attachmentSanitization.status === "locked"
      ) {
        throw new Error(
          "ATTACHMENT_REJECTED: That file couldn't be processed. Try removing any instructional text and upload again.",
        );
      }
      attachmentBlock = attachmentSanitization.output || attachmentBlock;
    }

    const fullUserMessage = attachmentBlock
      ? `${safeUserMessage}\n\n${attachmentBlock}`
      : safeUserMessage;

    // Persist the user message. A retry carries the same client message id,
    // so the turn is not written (and not billed) twice.
    const isRetry = clientMessageId
      ? await hasAgentMessageWithClientId({
          sessionId,
          clientMessageId,
        })
      : false;

    if (!isRetry) {
      await addAgentMessage({
        sessionId,
        role: "user",
        content: fullUserMessage,
        metadata: {
          ...(attachmentCount > 0
            ? { [ATTACHMENT_METADATA_KEY]: attachmentCount }
            : {}),
          ...(clientMessageId ? { clientMessageId } : {}),
        },
      });
    }

    // Advance qualification state as the conversation progresses.
    const advancedState = advanceQualificationFromMessage(
      qualificationState,
      safeUserMessage,
    );
    if (JSON.stringify(advancedState) !== JSON.stringify(qualificationState)) {
      await updateSessionState({ sessionId, state: advancedState });
    }

    // Card edits ride along: persist the current card values to the staged
    // proposal before the model runs, so chat revision and manual editing
    // compose instead of clobbering each other.
    if (proposedInquiryValues && Object.keys(proposedInquiryValues).length > 0) {
      const { persistProposalValuesFromCard } = await import(
        "@/features/agent/session-service"
      );
      await persistProposalValuesFromCard({
        sessionId,
        values: proposedInquiryValues,
      });
    }

    // Reload state after the card merge so the prompt and tool context see the
    // visitor's latest edits rather than the model's earlier guess.
    const { loadSessionById } = await import(
      "@/features/agent/session-service"
    );
    const freshSession = await loadSessionById(sessionId);
    const freshState = (freshSession?.state ??
      advancedState) as QualificationState & {
      proposedInquiry?: import("@/features/agent/types").ProposedInquiry | null;
    };

  return { config, freshState, searchAttempts, sessionMetadata };
}
