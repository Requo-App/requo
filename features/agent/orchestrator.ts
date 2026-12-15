/**
 * Agent Orchestrator
 *
 * Coordinates the conversational agent loop: builds system prompt, invokes LLM with tools,
 * handles streaming, persists messages, and manages telemetry.
 */

import "server-only";

import {
  type RawChatAttachment,
} from "@/lib/ai/chat-attachments";
import { logError } from "@/lib/observability/logger";
import {
  failAgentRun,
} from "@/features/agent/telemetry";
import {
  loadAgentSessionContext,
  prepareAgentTurn,
} from "./orchestrator-preflight";
import {
  buildAgentChatContext,
  streamAgentTurn,
} from "./orchestrator-streaming";

export { AGENT_UNAVAILABLE_COPY } from "./orchestrator-shared";

/**
 * Run the agent for one turn of conversation.
 * Returns the UI message stream response.
 */
export async function runAgent({
  sessionToken,
  userMessage,
  uiMessages,
  proposedInquiryValues,
  attachments = [],
  abortSignal,
  clientMessageId,
}: {
  sessionToken: string;
  userMessage?: string;
  uiMessages?: Array<{ role: string; content: string }>;
  proposedInquiryValues?: Record<string, unknown>;
  attachments?: RawChatAttachment[];
  abortSignal?: AbortSignal;
  clientMessageId?: string | null;
}): Promise<Response> {
  const { effectivePlan, releaseUsage, sessionData, settleUsage } =
    await loadAgentSessionContext(sessionToken);

  let runId: string | undefined;
  try {
    const { business } = sessionData;
    const { id: sessionId } = sessionData;

    const { config, freshState, searchAttempts, sessionMetadata } =
      await prepareAgentTurn({
        attachments,
        clientMessageId,
        effectivePlan,
        proposedInquiryValues,
        sessionData,
        uiMessages,
        userMessage,
      });

    const {
      attemptTrail,
      conversationHistory,
      fallbackModel,
      serving,
      systemPrompt,
      toolContext,
    } = await buildAgentChatContext({
      business,
      config,
      effectivePlan,
      freshState,
      sessionId,
    });

    return await streamAgentTurn({
      abortSignal,
      attemptTrail,
      business,
      conversationHistory,
      fallbackModel,
      onRunStarted: (startedRunId) => {
        runId = startedRunId;
      },
      searchAttempts,
      serving,
      sessionId,
      sessionMetadata,
      settleUsage,
      systemPrompt,
      toolContext,
    });
  } catch (error) {
    // Release even if preparation or telemetry creation failed. Provider
    // callbacks keep their existing settlement through the usageSettled guard.
    await releaseUsage();
    if (runId) {
      await failAgentRun({
        runId,
        error: error instanceof Error ? error.message : "Unknown error",
      }).catch((telemetryError) => {
        logError("agent.run.failure_record_failed", telemetryError, {
          sessionId: sessionData.id,
          runId,
        });
      });
    }

    throw error;
  }
}
