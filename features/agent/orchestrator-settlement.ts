import "server-only";

import { truncateToolOutput } from "@/lib/ai/tool-truncator";
import { getAiCanaryToken } from "@/lib/ai/canary";
import { filterAiOutput } from "@/lib/ai/output-filter";
import { logError } from "@/lib/observability/logger";
import { logAiSecurityEvent } from "@/lib/ai/security-events";
import { logAiInvocation } from "@/lib/ai/token-logger";
import { updateSessionMetadata } from "@/features/agent/session-service";
import { addAgentMessage } from "@/features/agent/message-service";
import {
  failAgentRun,
  updateAgentRun,
  computeEstimatedCostCents,
} from "@/features/agent/telemetry";
import type { SessionMetadata } from "@/features/agent/types";

import { AGENT_PROMPT_LEAK_FRAGMENTS, AGENT_SYSTEM_USER_ID } from "./orchestrator-shared";
import type { ChatModelResolution } from "./orchestrator-streaming-types";

/** Tool-step persistence + finish/abort/error settlement for one agent turn. */

import type {
  StreamTextOnFinishCallback,
  StreamTextOnStepFinishCallback,
} from "ai";

import type { agentTools } from "@/features/agent/tools";

type StreamCallbacks = {
  onStepFinish: StreamTextOnStepFinishCallback<typeof agentTools>;
  onFinish: StreamTextOnFinishCallback<typeof agentTools>;
  onAbort: () => void | Promise<void>;
  onError: (event: { error: unknown }) => void | Promise<void>;
};

export function createAgentStreamCallbacks({
  attemptTrail,
  business,
  run,
  searchAttempts,
  serving,
  sessionId,
  sessionMetadata,
  settleUsage,
  startedAt,
}: {
  attemptTrail: ChatModelResolution["attemptTrail"];
  business: { id: string };
  run: { id: string };
  searchAttempts: number;
  serving: ChatModelResolution["serving"];
  sessionId: string;
  sessionMetadata: SessionMetadata;
  settleUsage: (inputTokens: number, outputTokens: number) => Promise<void>;
  startedAt: number;
}): StreamCallbacks {
  return {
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
  };
}
