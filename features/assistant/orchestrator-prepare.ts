/** Assistant turn preparation: usage reservation guards, daily limits, session/sanitize/attachments/persist. */
/**
 * Assistant Orchestrator
 *
 * Coordinates the conversational assistant loop for business owners:
 * builds the system prompt from persisted history, invokes the LLM with
 * tools over the UI message stream transport, and manages telemetry.
 *
 * Ordering guarantee: the incoming user turn is persisted first and the
 * prompt is built from the conversation *after* that persist (the new turn
 * appended to the in-memory list), so the model always receives the user's
 * text — including on the first turn.
 */

import "server-only";

import {
  computeUsageWeight,
  releaseUsageReservation,
  reserveUsage,
  settleUsageReservation,
} from "@/lib/ai/usage-limiter";
import {
  checkAssistantFileUploadLimit,
  checkAssistantMessageLimit,
} from "@/lib/ai/conversation-limits";
import {
  ASSISTANT_ATTACHMENT_MAX_CHARS_PER_TURN,
  ASSISTANT_ATTACHMENT_MAX_FILES_PER_TURN,
  ATTACHMENT_METADATA_KEY,
  ChatAttachmentError,
  processChatAttachments,
  type RawChatAttachment,
} from "@/lib/ai/chat-attachments";
import { sanitizeAiInput } from "@/lib/ai/input-sanitizer";
import { logError } from "@/lib/observability/logger";
import type { PlanTier } from "@/lib/plans/plans";
import {
  loadOrCreateSession,
  addMessage,
} from "@/features/assistant/session-service";
import type {
  AssistantChatMessage,
  LoadedAssistantSession,
} from "./orchestrator-shared";

export async function reserveAssistantUsage({
  userId,
  businessId,
  plan,
}: {
  userId: string;
  businessId: string;
  plan: PlanTier;
}) {
  // Hard usage quota check — block requests that exceed the plan's monthly
  // allowance. The credit is reserved (not merely read): a cached read let
  // every concurrent turn pass the same stale total.
  const quotaResult = await reserveUsage({
    userId,
    businessId,
    taskType: "assistant_message",
    plan,
  });

  if (!quotaResult.allowed) {
    throw new Error(`QUOTA_EXCEEDED: ${quotaResult.message}`);
  }

  const usageReservation = quotaResult.reservation;
  let usageSettled = false;

  /** Release the reserved credit when the turn never reached the provider. */
  const releaseUsage = async () => {
    if (usageSettled) return;
    usageSettled = true;
    try {
      await releaseUsageReservation(usageReservation);
    } catch (releaseError) {
      logError("assistant.credit.release_failed", releaseError, {
        taskType: "assistant_message",
      });
    }
  };

  /**
   * Charge the reserved credit with what the turn actually spent. The
   * reservation row IS the usage event, so it settles the credit instead of
   * adding a second row.
   */
  const settleUsage = async (inputTokens: number, outputTokens: number) => {
    if (usageSettled) return;
    usageSettled = true;
    try {
      await settleUsageReservation(
        usageReservation,
        computeUsageWeight("assistant_message", { inputTokens, outputTokens }),
      );
    } catch (settleError) {
      logError("assistant.credit.settle_failed", settleError, {
        taskType: "assistant_message",
      });
    }
  };
  return { releaseUsage, settleUsage };
}

export async function assertAssistantTurnLimits({
  businessId,
  plan,
  attachments,
}: {
  businessId: string;
  plan: PlanTier;
  attachments: RawChatAttachment[];
}) {
  // Per-surface daily bucket — customer-independent, Assistant-only.
  const bucketResult = await checkAssistantMessageLimit({ businessId, plan });
  if (!bucketResult.allowed) {
    throw new Error(`ASSISTANT_LIMIT_EXCEEDED: ${bucketResult.message}`);
  }

  // Daily file-upload bucket — checked before parsing so a capped business
  // pays for neither extraction nor tokens. Text-only turns skip it.
  if (attachments.length > 0) {
    const uploadResult = await checkAssistantFileUploadLimit({
      businessId,
      plan,
    });
    if (!uploadResult.allowed) {
      throw new Error(`UPLOAD_LIMIT_EXCEEDED: ${uploadResult.message}`);
    }
  }
}

export async function prepareAssistantTurnInput({
  businessId,
  userId,
  userRole,
  plan,
  sessionId,
  clientMessages,
  attachments,
}: {
  businessId: string;
  userId: string;
  userRole: string;
  plan: PlanTier;
  sessionId?: string;
  clientMessages: AssistantChatMessage[];
  attachments: RawChatAttachment[];
}): Promise<{ session: LoadedAssistantSession; fullUserText: string }> {
  // Load or create session (server owns the identifier).
  const session = await loadOrCreateSession({
    businessId,
    userId,
    userRole,
    plan,
    sessionId,
  });

  // The latest user turn is the only client input we act on.
  const latestUserMessage = [...clientMessages]
    .reverse()
    .find((m) => m.role === "user");

  if (!latestUserMessage || !latestUserMessage.content.trim()) {
    throw new Error("A user message is required.");
  }

  const userText = latestUserMessage.content;

  // Mitigate prompt injection before untrusted input reaches a model with tools.
  const sanitized = await sanitizeAiInput(
    userText,
    `assistant:${session.sessionId}`,
  );
  if (sanitized.status === "rejected" || sanitized.status === "locked") {
    throw new Error(
      "INPUT_REJECTED: That message can't be processed. Please rephrase and try again.",
    );
  }
  const safeUserText = sanitized.output || userText;

  // Ephemeral attachments: parse to text for this turn only. Failures throw
  // ATTACHMENT_REJECTED (mapped to a 400) before anything is persisted.
  let attachmentBlock = "";
  let attachmentCount = 0;
  if (attachments.length > 0) {
    try {
      const processed = await processChatAttachments({
        files: attachments,
        maxFiles: ASSISTANT_ATTACHMENT_MAX_FILES_PER_TURN,
        maxCharsPerTurn: ASSISTANT_ATTACHMENT_MAX_CHARS_PER_TURN,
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

  // The parsed attachment text is untrusted content too: a document the
  // owner re-uploaded is usually one a customer sent them. It is sanitised
  // before it reaches a model that holds write tools.
  if (attachmentBlock) {
    const attachmentSanitization = await sanitizeAiInput(
      attachmentBlock,
      `assistant:${session.sessionId}`,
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

  const fullUserText = attachmentBlock
    ? `${safeUserText}\n\n${attachmentBlock}`
    : safeUserText;

  // Persist the user turn BEFORE building the prompt…
  await addMessage({
    sessionId: session.sessionId,
    role: "user",
    content: fullUserText,
    ...(attachmentCount > 0
      ? { metadata: { [ATTACHMENT_METADATA_KEY]: attachmentCount } }
      : {}),
  });
  return { session, fullUserText };
}
