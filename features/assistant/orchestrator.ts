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
  assertAssistantTurnLimits,
  prepareAssistantTurnInput,
  reserveAssistantUsage,
} from "./orchestrator-prepare";
import { buildAssistantConversation } from "./orchestrator-context";
import { streamAssistantTurn } from "./orchestrator-stream";
import type { RunAssistantParams } from "./orchestrator-shared";

export {
  ASSISTANT_UNAVAILABLE_COPY,
  type AssistantChatMessage,
} from "./orchestrator-shared";

/**
 * Run the assistant for one turn of conversation.
 * Returns the UI message stream response plus the canonical session id.
 */
export async function runAssistant({
  businessId,
  businessName,
  businessSlug: _businessSlug,
  userId,
  userRole,
  plan,
  businessTimezone,
  businessInstructions,
  sessionId,
  messages: clientMessages,
  attachments = [],
}: RunAssistantParams): Promise<{ response: Response; sessionId: string }> {
  const { releaseUsage, settleUsage } = await reserveAssistantUsage({
    userId,
    businessId,
    plan,
  });
  await assertAssistantTurnLimits({ businessId, plan, attachments });
  const { session, fullUserText } = await prepareAssistantTurnInput({
    businessId,
    userId,
    userRole,
    plan,
    sessionId,
    clientMessages,
    attachments,
  });
  const { systemPrompt, conversationMessages, toolContext, estimatedTokens } =
    buildAssistantConversation({
      businessId,
      userId,
      userRole,
      plan,
      businessName,
      businessTimezone,
      businessInstructions,
      session,
      fullUserText,
    });
  return streamAssistantTurn({
    businessId,
    userId,
    session,
    systemPrompt,
    conversationMessages,
    toolContext,
    estimatedTokens,
    settleUsage,
    releaseUsage,
  });
}
