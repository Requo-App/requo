/** Assistant streaming turn: fallback-model resolution, streamText wiring, step/finish/error callbacks. */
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

import { stepCountIs, streamText } from "ai";
import { resolveChatFallbackModel } from "@/lib/ai/chat-fallback";
import {
  CHAT_TOKEN_BUDGETS,
} from "@/lib/ai/token-budget";
import { truncateToolOutput } from "@/lib/ai/tool-truncator";
import { getAiCanaryToken } from "@/lib/ai/canary";
import { filterAiOutput } from "@/lib/ai/output-filter";
import { logError, logWarn } from "@/lib/observability/logger";
import { logAiSecurityEvent } from "@/lib/ai/security-events";
import { logAiInvocation } from "@/lib/ai/token-logger";
import { assistantTools } from "@/features/assistant/tools";
import type { ToolExecutionContext } from "@/features/assistant/types";
import {
  addMessage,
  updateSessionState,
} from "@/features/assistant/session-service";
import {
  ASSISTANT_UNAVAILABLE_COPY,
  getActiveAssistantTools,
  PROMPT_LEAK_FRAGMENTS,
  type AssistantChatMessage,
  type LoadedAssistantSession,
} from "./orchestrator-shared";

export async function streamAssistantTurn({
  businessId,
  userId,
  session,
  systemPrompt,
  conversationMessages,
  toolContext,
  estimatedTokens,
  settleUsage,
  releaseUsage,
}: {
  businessId: string;
  userId: string;
  session: LoadedAssistantSession;
  systemPrompt: string;
  conversationMessages: AssistantChatMessage[];
  toolContext: ToolExecutionContext;
  estimatedTokens: number;
  settleUsage: (inputTokens: number, outputTokens: number) => Promise<void>;
  releaseUsage: () => Promise<void>;
}): Promise<{ response: Response; sessionId: string }> {
  // Assistant: most generous tool-capable allowance first (Groq's 8K
  // TPM sits late — one turn can consume a whole Groq minute).
  const chatModel = await resolveChatFallbackModel({
    profile: "assistant_chat",
    estimatedTokens,
    telemetry: {
      userId,
      businessId,
      taskType: "assistant_message",
    },
  });
  const { fallbackModel, serving, attemptTrail } = chatModel;

  const startedAt = Date.now();

  try {
    // Invoke AI SDK with streaming and tools over the UI message stream, so
    // tool calls and tool results reach the client as structured parts.
    const result = streamText({
      model: fallbackModel,
      system: systemPrompt,
      messages: conversationMessages,
      tools: assistantTools,
      toolChoice: "auto",
      // Up to four tool steps plus a final text step: three chained tool
      // calls must still leave room for the closing answer, otherwise the
      // turn ends with zero text.
      stopWhen: stepCountIs(5),
      // Narrow active tools per step — twelve schemas on every step is the
      // largest fixed cost on this surface.
      prepareStep: async ({ stepNumber }) => {
        if (stepNumber >= 4) return { toolChoice: "none" as const };
        return { tools: getActiveAssistantTools(stepNumber) as typeof assistantTools };
      },
      // The fallback wrapper owns retries across providers. SDK-level retries
      // would repeat the whole candidate chain and double-charge quota.
      maxRetries: 0,
      // Retrieval and arithmetic over the business's own data, not prose.
      temperature: 0.2,
      maxOutputTokens: CHAT_TOKEN_BUDGETS.assistant.output,
      providerOptions: {
        // Gemini thinks by default with no cap: reasoning tokens can eat the
        // whole per-step budget and emit no candidate text. The budget cannot
        // be 0 — the 3.x generation rejects that outright with "Request
        // contains an invalid argument" — so 1 is the lowest value every
        // Gemini catalog entry accepts (3.5 Flash-Lite, 2.5 Flash, 2.5 Pro).
        // Keys for other providers are ignored, so this is safe shared.
        google: { thinkingConfig: { thinkingBudget: 1, includeThoughts: false } },
      },
      experimental_context: toolContext,
      onStepFinish: async (step) => {
        // Remember created/found entities for conversation continuity.
        const mentions: Record<string, string> = {};
        // Persist tool calls/results so history (and reloads) show what ran.
        // Live output is truncated like replayed output (4K cap).
        for (const toolResult of step.toolResults ?? []) {
          const raw = JSON.stringify(toolResult.output);
          const { output: capped } = truncateToolOutput(raw, false);
          await addMessage({
            sessionId: session.sessionId,
            role: "tool",
            content: capped,
            toolName: toolResult.toolName,
            toolCallId: toolResult.toolCallId,
            provider: serving.provider,
            model: serving.model,
          }).catch((err) => {
            logError("assistant.tool_result.persist_failed", err, {
              sessionId: session.sessionId,
            });
          });

          const output = toolResult.output as {
            type?: string;
            data?: { id?: unknown };
          } | null;
          if (
            output &&
            typeof output === "object" &&
            typeof output.data?.id === "string"
          ) {
            if (
              output.type === "inquiry_created" ||
              output.type === "inquiry_updated"
            ) {
              mentions.inquiryId = output.data.id;
            } else if (output.type === "quote_created") {
              mentions.quoteId = output.data.id;
            }
          }
        }

        if (Object.keys(mentions).length > 0) {
          const current = session.state.lastMentioned ?? {};
          await updateSessionState({
            sessionId: session.sessionId,
            state: {
              lastMentioned: { ...current, ...mentions },
            },
          }).catch((err) => {
            logError("assistant.session_state.update_failed", err, {
              sessionId: session.sessionId,
            });
          });
        }
      },
      onFinish: async ({ text, usage, finishReason }) => {
        const inputTokens = usage?.inputTokens ?? 0;
        const outputTokens = usage?.outputTokens ?? 0;

        if (attemptTrail.length > 0) {
          logWarn("assistant.model.attempt_trail", {
            sessionId: session.sessionId,
            servedBy: serving.modelId,
            trail: attemptTrail.map((t) => `${t.modelId} (${t.reason})`),
          });
        }

        // Filter model output before it is stored.
        const filtered = filterAiOutput(text, PROMPT_LEAK_FRAGMENTS, {
          canaryToken: getAiCanaryToken(),
        });

        if (filtered.status === "redacted") {
          await logAiSecurityEvent({
            eventType: "output_redacted",
            patternMatched: filtered.redactedPatterns.join(",") || "redacted",
            userId,
            businessId,
            rawInput: `assistant session:${session.sessionId} patterns:${filtered.redactedPatterns.join(",")}`,
          });
        }
        const isEmpty = !filtered.output.trim();

        // A zero-text turn is a failure, not a success: persisting an empty
        // assistant row poisons the next turn (Google rejects part-less
        // messages), and logging it as success hid the regression.
        if (isEmpty) {
          // The provider was called and the tokens were spent even though the
          // turn produced no text: charge the reserved credit for it.
          await settleUsage(inputTokens, outputTokens);
          void logAiInvocation({
            userId,
            businessId,
            taskType: "assistant_message",
            model: serving.model,
            provider: serving.provider,
            inputTokens,
            outputTokens,
            cacheHit: false,
            latencyMs: Date.now() - startedAt,
            status: "error",
            errorMessage: `empty_completion finishReason=${finishReason ?? "unknown"} serving=${serving.modelId} trail=${attemptTrail.map((t) => t.modelId).join(",")}`,
          }).catch((err) => {
            logError("assistant.invocation.log_failed", err, {
              taskType: "assistant_message",
            });
          });
          return;
        }

        // Persist assistant message
        await addMessage({
          sessionId: session.sessionId,
          role: "assistant",
          content: filtered.output,
          provider: serving.provider,
          model: serving.model,
        }).catch((err) => {
          logError("assistant.message.persist_failed", err, {
            sessionId: session.sessionId,
          });
        });

        // Charge the reserved credit with what the turn actually spent. The
        // reservation row IS the usage event, so it settles the credit
        // instead of adding a second row.
        await settleUsage(inputTokens, outputTokens);

        // Attribute token spend for this surface (non-blocking)
        void logAiInvocation({
          userId,
          businessId,
          taskType: "assistant_message",
          model: serving.model,
          provider: serving.provider,
          inputTokens,
          outputTokens,
          cacheHit: false,
          latencyMs: Date.now() - startedAt,
          status: "success",
        }).catch((err) => {
          logError("assistant.invocation.log_failed", err, {
            taskType: "assistant_message",
          });
        });
      },
      onError: async ({ error }) => {
        logError("assistant.stream.failed", error, {
          sessionId: session.sessionId,
        });
        // The turn failed after the provider was called: the reserved credit
        // is charged rather than released.
        await settleUsage(0, 0);
        void logAiInvocation({
          userId,
          businessId,
          taskType: "assistant_message",
          model: serving.model,
          provider: serving.provider,
          inputTokens: 0,
          outputTokens: 0,
          cacheHit: false,
          latencyMs: Date.now() - startedAt,
          status: "error",
          errorMessage: error instanceof Error ? error.message : "Unknown error",
        }).catch(() => {});
      },
    });

    return {
      response: result.toUIMessageStreamResponse({
        onError: () => ASSISTANT_UNAVAILABLE_COPY,
      }),
      sessionId: session.sessionId,
    };
  } catch (error) {
    logError("assistant.turn.failed", error, {
      sessionId: session.sessionId,
    });
    // The turn never reached the provider: release the reserved credit.
    await releaseUsage();
    throw error;
  }
}
