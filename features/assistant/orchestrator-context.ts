/** Assistant conversation context: history replay, system prompt, compaction, tool context, token estimate. */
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
  CHAT_TOKEN_BUDGETS,
  compactMessages,
  estimateChatRequestTokens,
  measurePromptOverhead,
} from "@/lib/ai/token-budget";
import { truncateToolOutput } from "@/lib/ai/tool-truncator";
import type { PlanTier } from "@/lib/plans/plans";
import { assistantTools } from "@/features/assistant/tools";
import type { ToolExecutionContext } from "@/features/assistant/types";
import { generateSystemPrompt } from "@/features/assistant/prompts/system-prompt";
import type {
  AssistantChatMessage,
  LoadedAssistantSession,
} from "./orchestrator-shared";

export function buildAssistantConversation({
  businessId,
  userId,
  userRole,
  plan,
  businessName,
  businessTimezone,
  businessInstructions,
  session,
  fullUserText,
}: {
  businessId: string;
  userId: string;
  userRole: string;
  plan: PlanTier;
  businessName: string;
  businessTimezone?: string;
  businessInstructions?: string;
  session: LoadedAssistantSession;
  fullUserText: string;
}) {
  // …and build the prompt from the conversation AFTER the persist, so the
  // model receives the user's text on every turn (including the first).
  //
  // History hygiene:
  // - Empty user/assistant rows (written before the empty-content guard) are
  //   dropped: the Google provider rejects messages with no parts.
  // - Tool rows are replayed as compact text context (`[data from <tool>]`),
  //   not as real `tool` role messages: our rows record results without the
  //   matching tool-call ids in the same assistant message, and a mismatched
  //   pair is a provider 400. Replaying the data as text keeps follow-ups
  //   grounded in retrieved values instead of prose paraphrase.
  const historyParts: AssistantChatMessage[] = [];
  for (const m of session.messages) {
    if (m.role === "tool") {
      const toolName =
        (m as { toolName?: string | null }).toolName ?? "tool";
      const raw = typeof m.content === "string" ? m.content : "";
      if (!raw.trim()) continue;
      const { output } = truncateToolOutput(raw, false);
      historyParts.push({
        role: "assistant",
        content: `[data from ${toolName}] ${output}`,
      });
    } else if (m.role === "user" || m.role === "assistant") {
      if (!m.content.trim()) continue;
      historyParts.push({
        role: m.role as "user" | "assistant",
        content: m.content,
      });
    }
  }
  historyParts.push({ role: "user", content: fullUserText });

  // Build system prompt first so overhead is measured, not guessed.
  // (Plan-aware, with the business-local date so the model fills dateRange
  // without inventing it.)
  const systemPrompt = generateSystemPrompt({
    businessName,
    plan,
    userRole,
    businessTimezone,
    businessInstructions,
  });
  const measuredOverhead = measurePromptOverhead(systemPrompt, assistantTools);

  const conversationMessages: AssistantChatMessage[] = compactMessages(
    historyParts,
    CHAT_TOKEN_BUDGETS.assistant.input,
  );

  // Build tool context (pre-validated, never from user input or LLM output)
  const toolContext: ToolExecutionContext = {
    businessId,
    userId,
    userRole,
    plan,
    session,
  };

  const estimatedTokens = estimateChatRequestTokens(
    conversationMessages,
    CHAT_TOKEN_BUDGETS.assistant.output,
    measuredOverhead,
  );
  return { systemPrompt, conversationMessages, toolContext, estimatedTokens };
}
