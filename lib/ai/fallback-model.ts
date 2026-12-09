import "server-only";

import type {
  LanguageModelV3,
  LanguageModelV3CallOptions,
  LanguageModelV3GenerateResult,
  LanguageModelV3StreamPart,
  LanguageModelV3StreamResult,
} from "@ai-sdk/provider";
import { after } from "next/server";

import { logAiRoutingEvent } from "@/lib/ai/routing-events";
import {
  isModelDead,
  recordModelSuccess,
  reserveModelCapacity,
  type ModelCapacityReservation,
} from "@/lib/ai/capacity-selector";
import { getCorrelationId, newCorrelationId } from "@/lib/observability/correlation";

// ---------------------------------------------------------------------------
// Fallback Language Model — cross-model resilience that preserves streaming
//
// AI SDK 6 has no cross-model fallback primitive, and `await result.warnings`
// is not usable as a readiness probe: it buffers the entire generation.
// This wrapper is the only seam that keeps streaming: `streamText` calls
// `doStream` once per step, so each step independently walks the ordered
// candidate list from `selectModels`.
//
// Contract:
// - Immediate failures (throw before any chunk, e.g. 429/401/400 from the
//   provider's failed-response handler) are caught and retried on the next
//   candidate.
// - A head `{type: "error"}` part means nothing reached the client yet, so it
//   is also treated as an immediate failure and retried. Mid-stream errors
//   (after real parts) are piped through — the client already has partial
//   output and a retry would duplicate it.
// - Non-retryable errors still advance to the next *provider*: a 400 one
//   provider rejects (e.g. Google's empty-part rejection) often succeeds
//   elsewhere. Attempts are bounded by `maxAttempts`.
// - A "model does not exist" failure (404 / model-not-found) is skipped
//   WITHOUT consuming an attempt: the candidate is logged, evicted with a
//   cooldown measured in hours, and the loop continues. Stale catalog entries
//   therefore cost nothing at runtime.
// - Oversized payloads (context-length / request-too-large) route to
//   shrink-or-escalate: remaining candidates are preferred by larger context
//   window rather than retried unchanged.
// - Every candidate is wrapped in `stripReasoningMiddleware`. Because any
//   candidate can serve any step, the prompt must stay portable: `streamText`
//   replays earlier steps' reasoning parts into later prompts, and the
//   OpenAI-compatible shape serializes those as `reasoning_content`, which
//   some OpenAI-compatible providers reject with a 400.
// - Every dispatch reserves its request and token capacity atomically before
//   the provider call. A success settles to real usage; a refused request
//   releases the token hold while keeping the request counted; a timeout keeps
//   the conservative estimate. The serving model is reported through
//   `onModelSelected` so the orchestrator can persist and log it.
// ---------------------------------------------------------------------------

import {
  candidateModel,
  candidatesFor,
  contextWindowOf,
  parseModelId,
  reorderForOversized,
  type FallbackModelOptions,
  type FallbackModelSelected,
} from "./fallback-model-candidates";
import {
  noteAttemptFailed,
  safeBookkeeping,
  usageFromProvider,
} from "./fallback-model-bookkeeping";
import {
  observeReservationStream,
  peekHead,
  reemitWithHead,
} from "./fallback-model-stream";

export function createFallbackLanguageModel(
  opts: FallbackModelOptions,
): LanguageModelV3 {
  const { modelIds, onModelSelected, onAttemptFailed } = opts;
  const maxAttempts = opts.maxAttempts ?? 5;
  const estimatedTokens = opts.estimatedTokens;
  const telemetry = opts.telemetry;
  const routingCorrelationId = telemetry
    ? (getCorrelationId() ?? newCorrelationId("ai"))
    : null;
  // `streamText` calls the same model once per tool step. Once a fallback
  // candidate has served a step successfully, try it first for the remaining
  // steps in that turn instead of repeatedly burning the attempt budget on
  // providers that already failed moments earlier.
  let preferredModelId: `${string}:${string}` | undefined;

  function reportRoutingEvent(input: {
    selected: FallbackModelSelected;
    eventType: "attempt_failed" | "fallback_selected";
    reason?: string | null;
    statusCode?: number | null;
    latencyMs?: number | null;
    attempt?: number;
  }) {
    if (!telemetry || !routingCorrelationId) return;

    const write = logAiRoutingEvent({
      eventType: input.eventType,
      correlationId: routingCorrelationId,
      taskType: telemetry.taskType,
      userId: telemetry.userId ?? null,
      businessId: telemetry.businessId ?? null,
      provider: input.selected.provider,
      model: input.selected.model,
      reason: input.reason ?? null,
      statusCode: input.statusCode ?? null,
      latencyMs: input.latencyMs ?? null,
      attempt: input.attempt ?? 0,
    });

    try {
      // Keep the write alive past the response: on serverless the runtime can
      // freeze immediately after the turn, which would drop exactly the
      // failed-turn diagnostics these events exist to explain.
      after(() => write);
    } catch {
      // No request scope (background worker, script, test): best-effort write.
      void write;
    }
  }

  function turnSignalFor(
    options: LanguageModelV3CallOptions,
  ): AbortSignal | undefined {
    if (!opts.deadlineMs || opts.deadlineMs <= 0) {
      return options.abortSignal;
    }
    const deadline = AbortSignal.timeout(opts.deadlineMs);
    return options.abortSignal
      ? AbortSignal.any([options.abortSignal, deadline])
      : deadline;
  }

  function attemptOptions(
    options: LanguageModelV3CallOptions,
    selected: FallbackModelSelected,
    turnSignal: AbortSignal | undefined,
  ): { callOptions: LanguageModelV3CallOptions; cleanup: () => void } {
    const timeoutMs = opts.getTimeoutMs?.(selected);
    const timeoutController = timeoutMs === undefined ? undefined : new AbortController();
    const timer = timeoutController
      ? setTimeout(() => {
          timeoutController.abort(new DOMException("Provider timed out", "TimeoutError"));
        }, timeoutMs)
      : undefined;
    const cleanup = () => clearTimeout(timer);
    const signals = [turnSignal, timeoutController?.signal].filter(
      (signal): signal is AbortSignal => Boolean(signal),
    );
    return {
      callOptions:
        signals.length === 0
          ? options
          : {
              ...options,
              abortSignal:
                signals.length === 1 ? signals[0] : AbortSignal.any(signals),
            },
      cleanup,
    };
  }

  async function reserveCandidate(
    candidate: `${string}:${string}`,
  ): Promise<ModelCapacityReservation | null> {
    try {
      return await reserveModelCapacity(candidate, estimatedTokens ?? 0);
    } catch (error) {
      console.warn("[ai-fallback] Capacity reservation failed:", error);
      return null;
    }
  }

  // Providers whose credentials failed earlier in this wrapper's lifetime.
  // The router's Redis cooldown already filters chain construction, but a
  // chain that was built before the failure (and every later tool step that
  // reuses it) would otherwise spend all remaining attempts on the same bad
  // key. Skipping is free: it consumes no attempt budget.
  const coolingProviders = new Set<string>();

  if (modelIds.length === 0) {
    throw new Error("createFallbackLanguageModel requires at least one modelId");
  }

  return {
    specificationVersion: "v3",
    provider: "fallback",
    modelId: modelIds[0],
    supportedUrls: {},

    async doGenerate(
      options: LanguageModelV3CallOptions,
    ): Promise<LanguageModelV3GenerateResult> {
      const turnSignal = turnSignalFor(options);
      let remaining = candidatesFor(modelIds, maxAttempts, preferredModelId);
      let lastError: unknown = null;
      let attemptsUsed = 0;
      let routingFailures = 0;

      while (remaining.length > 0 && attemptsUsed < maxAttempts) {
        turnSignal?.throwIfAborted();
        const candidate = remaining.shift() as `${string}:${string}`;
        const selected = parseModelId(candidate);
        if (coolingProviders.has(selected.provider)) {
          console.warn(
            `[ai-fallback] Skipping model on a cooling provider (no attempt consumed): model="${candidate}"`,
          );
          onAttemptFailed?.(selected, new Error("provider auth cooldown"));
          routingFailures += 1;
          reportRoutingEvent({
            selected,
            eventType: "attempt_failed",
            reason: "provider_cooldown",
            attempt: routingFailures,
          });
          continue;
        }
        try {
          if (await isModelDead(candidate)) {
            console.warn(
              `[ai-fallback] Skipping dead model (no attempt consumed): model="${candidate}"`,
            );
            onAttemptFailed?.(selected, new Error("model_not_found (cached dead)"));
            routingFailures += 1;
            reportRoutingEvent({
              selected,
              eventType: "attempt_failed",
              reason: "model_not_found",
              attempt: routingFailures,
            });
            continue;
          }
        } catch {
          // Dead-check failure must never block a turn.
        }

        const reservation = await reserveCandidate(candidate);
        if (!reservation) {
          const refusal = new Error(
            `No capacity available for ${candidate} (reserved by another request).`,
          );
          lastError = refusal;
          // The turn is served by a later candidate, but the attempt trail
          // should record why this one was skipped.
          onAttemptFailed?.(selected, refusal);
          routingFailures += 1;
          reportRoutingEvent({
            selected,
            eventType: "attempt_failed",
            reason: "capacity",
            attempt: routingFailures,
          });
          continue;
        }

        const startedAt = Date.now();
        const { callOptions, cleanup } = attemptOptions(options, selected, turnSignal);
        try {
          const model = candidateModel(candidate);
          const result = await model.doGenerate(callOptions);
          await safeBookkeeping(
            reservation.settle(usageFromProvider(result.usage)),
          );
          void recordModelSuccess(candidate, Date.now() - startedAt).catch(
            () => {},
          );
          if (routingFailures > 0) {
            reportRoutingEvent({
              selected,
              eventType: "fallback_selected",
              latencyMs: Date.now() - startedAt,
              attempt: routingFailures + 1,
            });
          }
          onModelSelected?.(selected);
          preferredModelId = candidate;
          return result;
        } catch (error) {
          cleanup();
          if (turnSignal?.aborted) {
            // Caller cancellation or the turn deadline: stop the chain. The
            // request was dispatched, so keep the conservative token hold.
            await safeBookkeeping(reservation.settle());
            throw error;
          }
          lastError = error;
          routingFailures += 1;
          const outcome = await noteAttemptFailed(
            candidate,
            selected,
            error,
            reservation,
            onAttemptFailed,
            turnSignal?.aborted ?? false,
            Date.now() - startedAt,
            routingFailures,
            (failure) =>
              reportRoutingEvent({
                selected,
                eventType: "attempt_failed",
                ...failure,
              }),
          );
          if (!outcome.advance) throw error;
          if (outcome.dead) {
            // Stale identifier costs nothing — do not consume the budget.
            continue;
          }
          if (outcome.providerCooled) {
            coolingProviders.add(selected.provider);
            remaining = remaining.filter(
              (id) => parseModelId(id).provider !== selected.provider,
            );
          }
          if (outcome.countsAttempt) attemptsUsed += 1;
          if (outcome.oversized) {
            remaining = reorderForOversized(
              remaining,
              contextWindowOf(candidate),
            );
          }
        } finally {
          cleanup();
        }
      }

      throw lastError instanceof Error
        ? lastError
        : new Error("All fallback models failed.");
    },

    async doStream(
      options: LanguageModelV3CallOptions,
    ): Promise<LanguageModelV3StreamResult> {
      const turnSignal = turnSignalFor(options);
      let remaining = candidatesFor(modelIds, maxAttempts, preferredModelId);
      let lastError: unknown = null;
      let attemptsUsed = 0;
      let routingFailures = 0;

      while (remaining.length > 0 && attemptsUsed < maxAttempts) {
        turnSignal?.throwIfAborted();
        const candidate = remaining.shift() as `${string}:${string}`;
        const selected = parseModelId(candidate);
        if (coolingProviders.has(selected.provider)) {
          console.warn(
            `[ai-fallback] Skipping model on a cooling provider (no attempt consumed): model="${candidate}"`,
          );
          onAttemptFailed?.(selected, new Error("provider auth cooldown"));
          routingFailures += 1;
          reportRoutingEvent({
            selected,
            eventType: "attempt_failed",
            reason: "provider_cooldown",
            attempt: routingFailures,
          });
          continue;
        }
        try {
          if (await isModelDead(candidate)) {
            console.warn(
              `[ai-fallback] Skipping dead model (no attempt consumed): model="${candidate}"`,
            );
            onAttemptFailed?.(selected, new Error("model_not_found (cached dead)"));
            routingFailures += 1;
            reportRoutingEvent({
              selected,
              eventType: "attempt_failed",
              reason: "model_not_found",
              attempt: routingFailures,
            });
            continue;
          }
        } catch {
          // Dead-check failure must never block a turn.
        }

        const reservation = await reserveCandidate(candidate);
        if (!reservation) {
          const refusal = new Error(
            `No capacity available for ${candidate} (reserved by another request).`,
          );
          lastError = refusal;
          // The turn is served by a later candidate, but the attempt trail
          // should record why this one was skipped.
          onAttemptFailed?.(selected, refusal);
          routingFailures += 1;
          reportRoutingEvent({
            selected,
            eventType: "attempt_failed",
            reason: "capacity",
            attempt: routingFailures,
          });
          continue;
        }

        const startedAt = Date.now();
        const { callOptions, cleanup } = attemptOptions(options, selected, turnSignal);
        try {
          const model = candidateModel(candidate);
          const result = await model.doStream(callOptions);
          const { buffered, head, reader, doneEarly } =
            await peekHead(result);
          // Once the stream is ready, only caller cancellation and the step's
          // deadline remain active while the consumer reads the response.
          cleanup();

          if (head && head.type === "error") {
            const streamError = (head as { error?: unknown }).error ?? head;
            try {
              await reader.cancel();
            } catch {
              // Ignore — the stream is already errored.
            }
            throw streamError;
          }

          // Empty-but-clean streams are passed through unchanged; the
          // reservation settles against the estimate because no usage part
          // exists, and the orchestrator still decides whether zero text is a
          // failed turn.
          const baseStream = doneEarly
            ? new ReadableStream<LanguageModelV3StreamPart>({
                start(controller) {
                  for (const part of buffered) controller.enqueue(part);
                  controller.close();
                },
              })
            : reemitWithHead(buffered, reader);
          const stream = observeReservationStream(
            baseStream,
            candidate,
            reservation,
            startedAt,
            () => {
              // A mid-stream error cannot be retried without duplicating
              // output, but the next step of the same turn should not try
              // this candidate first again.
              if (preferredModelId === candidate) preferredModelId = undefined;
            },
            () => turnSignal?.aborted === true,
          );

          if (routingFailures > 0) {
            reportRoutingEvent({
              selected,
              eventType: "fallback_selected",
              latencyMs: Date.now() - startedAt,
              attempt: routingFailures + 1,
            });
          }
          onModelSelected?.(selected);
          preferredModelId = candidate;
          return {
            stream,
            ...(result.request ? { request: result.request } : {}),
            ...(result.response ? { response: result.response } : {}),
          };
        } catch (error) {
          cleanup();
          if (turnSignal?.aborted) {
            // Caller cancellation or the turn deadline: stop the chain. The
            // request was dispatched, so keep the conservative token hold.
            await safeBookkeeping(reservation.settle());
            throw error;
          }
          lastError = error;
          routingFailures += 1;
          const outcome = await noteAttemptFailed(
            candidate,
            selected,
            error,
            reservation,
            onAttemptFailed,
            turnSignal?.aborted ?? false,
            Date.now() - startedAt,
            routingFailures,
            (failure) =>
              reportRoutingEvent({
                selected,
                eventType: "attempt_failed",
                ...failure,
              }),
          );
          if (!outcome.advance) throw error;
          if (outcome.dead) continue;
          if (outcome.providerCooled) {
            coolingProviders.add(selected.provider);
            remaining = remaining.filter(
              (id) => parseModelId(id).provider !== selected.provider,
            );
          }
          if (outcome.countsAttempt) attemptsUsed += 1;
          if (outcome.oversized) {
            remaining = reorderForOversized(
              remaining,
              contextWindowOf(candidate),
            );
          }
        }
      }

      throw lastError instanceof Error
        ? lastError
        : new Error("All fallback models failed.");
    },
  };
}

export type {
  FallbackAttemptTrailEntry,
  FallbackModelOptions,
  FallbackModelSelected,
} from "./fallback-model-candidates";
