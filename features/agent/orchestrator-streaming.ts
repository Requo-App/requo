import "server-only";

import { stepCountIs, streamText } from "ai";
import { resolveChatFallbackModel } from "@/lib/ai/chat-fallback";
import {
  CHAT_TOKEN_BUDGETS,
  compactMessages,
  estimateChatRequestTokens,
  measurePromptOverhead,
} from "@/lib/ai/token-budget";
import { truncateToolOutput } from "@/lib/ai/tool-truncator";
import { getAiCanaryToken } from "@/lib/ai/canary";
import { filterAiOutput } from "@/lib/ai/output-filter";
import { logError } from "@/lib/observability/logger";
import { logAiSecurityEvent } from "@/lib/ai/security-events";
import { logAiInvocation } from "@/lib/ai/token-logger";
import { getEffectivePlanForBusiness } from "@/lib/billing/subscription-service";
import { agentTools } from "@/features/agent/tools";
import {
  loadSessionByToken,
  updateSessionMetadata,
} from "@/features/agent/session-service";
import {
  addAgentMessage,
  buildAiSdkMessages,
} from "@/features/agent/message-service";
import {
  startAgentRun,
  updateAgentRun,
  failAgentRun,
  computeEstimatedCostCents,
} from "@/features/agent/telemetry";
import type {
  AgentToolContext,
  QualificationState,
  SessionMetadata,
} from "@/features/agent/types";
import {
  AGENT_PROMPT_LEAK_FRAGMENTS,
  AGENT_SYSTEM_USER_ID,
  AGENT_UNAVAILABLE_COPY,
  buildSystemPrompt,
} from "./orchestrator-shared";

import type { AgentConfig } from "@/features/agent/types";

type ChatModelResolution = Awaited<ReturnType<typeof resolveChatFallbackModel>>;
type SessionData = NonNullable<Awaited<ReturnType<typeof loadSessionByToken>>>;

/** Build tool context, system prompt, bounded history, and resolve the
 * fallback model chain for one turn. */
export async function buildAgentChatContext({
  business,
  config,
  effectivePlan,
  freshState,
  sessionId,
}: {
  business: SessionData["business"];
  config: AgentConfig | null | undefined;
  effectivePlan: Awaited<ReturnType<typeof getEffectivePlanForBusiness>>;
  freshState: QualificationState & {
    proposedInquiry?: import("@/features/agent/types").ProposedInquiry | null;
  };
  sessionId: string;
}) {
    // Build tool context (pre-validated, never from user input or LLM output)
    // The orchestrator is given the currently staged proposal so a revision
    // starts from the current values rather than re-deriving from the
    // transcript.
    const toolContext: AgentToolContext = {
      sessionId,
      businessId: business.id,
      business: {
        id: business.id,
        name: business.name,
        slug: business.slug,
        plan: effectivePlan,
        shortDescription: business.shortDescription,
        contactEmail: business.contactEmail,
        inquiryFormConfig: business.inquiryFormConfig,
      },
      state: freshState as QualificationState,
    };

    // Build system prompt first so overhead is measured, not guessed.
    const systemPrompt = buildSystemPrompt({
      businessName: business.name,
      config,
      state: freshState,
      businessType: (business as { businessType?: string | null }).businessType ?? null,
    });
    const measuredOverhead = measurePromptOverhead(systemPrompt, agentTools);

    // Build a bounded conversation context before selecting a provider.
    // buildAiSdkMessages already drops empty rows (Google rejects part-less
    // messages) and orders by (createdAt, id) for stable replay.
    const conversationHistory = compactMessages(
      await buildAiSdkMessages(sessionId),
      CHAT_TOKEN_BUDGETS.agent.input,
    );

    const estimatedTokens = estimateChatRequestTokens(
      conversationHistory,
      CHAT_TOKEN_BUDGETS.agent.output,
      measuredOverhead,
    );

    // Public Agent: fastest provider that genuinely fits short turns.
    const chatModel = await resolveChatFallbackModel({
      profile: "agent_chat",
      estimatedTokens,
      telemetry: {
        userId: AGENT_SYSTEM_USER_ID,
        businessId: business.id,
        taskType: "agent_conversation",
      },
    });
    const { fallbackModel, serving, attemptTrail } = chatModel;

  return {
    attemptTrail,
    conversationHistory,
    fallbackModel,
    serving,
    systemPrompt,
    toolContext,
  };
}

/** Start the telemetry run and stream the model turn with tool-step
 * persistence and finish/abort/error settlement. */
export async function streamAgentTurn({
  abortSignal,
  attemptTrail,
  business,
  conversationHistory,
  fallbackModel,
  onRunStarted,
  searchAttempts,
  serving,
  sessionId,
  sessionMetadata,
  settleUsage,
  systemPrompt,
  toolContext,
}: {
  abortSignal?: AbortSignal;
  attemptTrail: ChatModelResolution["attemptTrail"];
  business: { id: string };
  conversationHistory: Awaited<ReturnType<typeof buildAiSdkMessages>>;
  fallbackModel: ChatModelResolution["fallbackModel"];
  onRunStarted: (runId: string) => void;
  searchAttempts: number;
  serving: ChatModelResolution["serving"];
  sessionId: string;
  sessionMetadata: SessionMetadata;
  settleUsage: (inputTokens: number, outputTokens: number) => Promise<void>;
  systemPrompt: string;
  toolContext: AgentToolContext;
}) {
    // Start telemetry run (with the first candidate — the fallback wrapper
    // attributes the serving model in onFinish for messages and logging).
    const run = await startAgentRun({
      businessId: business.id,
      sessionId,
      model: serving.model,
      provider: serving.provider,
      metadata: {
        searchAttempts,
      },
    });

    onRunStarted(run.id);
    const startedAt = Date.now();

    // Invoke AI SDK with streaming and tools (AI SDK v6 API)
    const result = streamText({
      model: fallbackModel,
      system: systemPrompt,
      messages: conversationHistory,
      tools: agentTools,
      toolChoice: "auto",
      // Up to four tool steps plus a final text step: chained tool calls must
      // still leave room for the closing answer, otherwise the turn ends
      // with zero text.
      stopWhen: stepCountIs(5),
      // The fallback wrapper owns retries across providers. SDK-level retries
      // would repeat the whole candidate chain and double-charge quota.
      maxRetries: 0,
      // Cancellation must reach the provider: an aborted turn that keeps
      // running spends tokens the visitor already walked away from.
      abortSignal,
      // Retrieval and qualification, not prose.
      temperature: 0.2,
      maxOutputTokens: CHAT_TOKEN_BUDGETS.agent.output,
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
        // Persist tool results as messages (live output truncated like replay).
        for (const toolResult of step.toolResults ?? []) {
          const raw = JSON.stringify(toolResult.output);
          const { output: capped } = truncateToolOutput(raw, false);
          await addAgentMessage({
            sessionId,
            role: "tool",
            content: capped,
            toolName: toolResult.toolName,
            toolCallId: toolResult.toolCallId,
          });

          // Track search attempts for handoff trigger
          if (toolResult.toolName === "search_knowledge") {
            const newSearchAttempts = searchAttempts + 1;
            await updateSessionMetadata({
              sessionId,
              metadata: {
                ...sessionMetadata,
                searchAttempts: newSearchAttempts,
              },
            });
          }
        }
      },
      onFinish: async (completion) => {
        const inputTokens = completion.usage?.inputTokens ?? 0;
        const outputTokens = completion.usage?.outputTokens ?? 0;

        // Provider quota was settled per step by the fallback wrapper.

        // Filter model output before it is stored or displayed.
        const filtered = filterAiOutput(
          completion.text,
          AGENT_PROMPT_LEAK_FRAGMENTS,
          { canaryToken: getAiCanaryToken() },
        );

        if (filtered.status === "redacted") {
          await logAiSecurityEvent({
            eventType: "output_redacted",
            patternMatched: filtered.redactedPatterns.join(",") || "redacted",
            businessId: business.id,
            rawInput: `agent session:${sessionId} patterns:${filtered.redactedPatterns.join(",")}`,
          });
        }
        const isEmpty = !filtered.output.trim();
        const finishReason =
          (completion as { finishReason?: unknown }).finishReason ??
          "unknown";

        // Update run telemetry (always — the model call happened even when
        // it produced no text). Records the serving model and the attempt
        // trail for post-hoc diagnosis.
        const estimatedCost = computeEstimatedCostCents({
          inputTokens,
          outputTokens,
          model: serving.model,
          provider: serving.provider,
        });

        await updateAgentRun({
          runId: run.id,
          status: "completed",
          inputTokens,
          outputTokens,
          estimatedCostCents: estimatedCost,
          // A recovered turn ends clean: an attempt that failed mid-turn
          // (and was retried) must not leave its error on a completed run,
          // and the columns record the model that actually served the turn.
          error: null,
          model: serving.model,
          provider: serving.provider,
          completedAt: new Date(),
          metadata: {
            searchAttempts,
            servingModelId: serving.modelId,
            attemptTrail,
          },
        });

        // Charge the reserved credit with what the turn actually spent. The
        // reservation row IS the usage event, so it settles the credit
        // instead of adding a second row. A failed turn is charged too: the
        // provider was called and the tokens were spent even when no text
        // came back.
        await settleUsage(inputTokens, outputTokens);

        if (isEmpty) {
          // A zero-text turn is a failure, not a success: skip the empty
          // assistant row (it renders as silence) and log it as an error so
          // it stops looking healthy in the logs.
          void logAiInvocation({
            userId: AGENT_SYSTEM_USER_ID,
            businessId: business.id,
            taskType: "agent_conversation",
            model: serving.model,
            provider: serving.provider,
            inputTokens,
            outputTokens,
            cacheHit: false,
            latencyMs: Date.now() - startedAt,
            status: "error",
            errorMessage: `empty_completion finishReason=${String(finishReason)}`,
          }).catch((err) => {
            logError("agent.invocation.log_failed", err, {
              sessionId,
              taskType: "agent_conversation",
            });
          });
          return;
        }

        // Persist assistant response
        await addAgentMessage({
          sessionId,
          role: "assistant",
          content: filtered.output,
          provider: serving.provider,
          model: serving.model,
          metadata: {
            inputTokens,
            outputTokens,
          },
        });

        // Attribute token spend for this surface (non-blocking)
        void logAiInvocation({
          userId: AGENT_SYSTEM_USER_ID,
          businessId: business.id,
          taskType: "agent_conversation",
          model: serving.model,
          provider: serving.provider,
          inputTokens,
          outputTokens,
          cacheHit: false,
          latencyMs: Date.now() - startedAt,
          status: "success",
        }).catch((err) => {
          logError("agent.invocation.log_failed", err, {
            sessionId,
            taskType: "agent_conversation",
          });
        });
      },
      onAbort: async () => {
        // The visitor stopped generating. The provider call was cancelled, so
        // the reserved credit settles at its minimum and the run is closed
        // instead of being left "running".
        await settleUsage(0, 0);
        await failAgentRun({
          runId: run.id,
          error: "aborted",
        });
        await updateAgentRun({
          runId: run.id,
          metadata: {
            searchAttempts,
            servingModelId: serving.modelId,
            attemptTrail,
          },
        }).catch(() => {});
      },
      onError: async ({ error }) => {
        logError("agent.stream.failed", error, {
          sessionId,
          runId: run.id,
        });
        // The turn failed after the provider was called: the reserved credit
        // is charged for what was spent rather than released.
        await settleUsage(0, 0);
        await failAgentRun({
          runId: run.id,
          error: error instanceof Error ? error.message : "Unknown error",
        });
        await updateAgentRun({
          runId: run.id,
          metadata: {
            searchAttempts,
            servingModelId: serving.modelId,
            attemptTrail,
          },
        }).catch(() => {});
        void logAiInvocation({
          userId: AGENT_SYSTEM_USER_ID,
          businessId: business.id,
          taskType: "agent_conversation",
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

    return result.toUIMessageStreamResponse({
      onError: () => AGENT_UNAVAILABLE_COPY,
    });
}
