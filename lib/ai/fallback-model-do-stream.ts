import "server-only";

import type {
  LanguageModelV3CallOptions,
  LanguageModelV3StreamPart,
  LanguageModelV3StreamResult,
} from "@ai-sdk/provider";

import { isModelDead } from "@/lib/ai/capacity-selector";

import {
  candidateModel,
  candidatesFor,
  contextWindowOf,
  parseModelId,
  reorderForOversized,
} from "./fallback-model-candidates";
import {
  noteAttemptFailed,
  safeBookkeeping,
} from "./fallback-model-bookkeeping";
import type { FallbackContext } from "./fallback-model-context";
import {
  attemptOptions,
  reportRoutingEvent,
  reserveCandidate,
  turnSignalFor,
} from "./fallback-model-helpers";
import {
  observeReservationStream,
  peekHead,
  reemitWithHead,
} from "./fallback-model-stream";

/** Streaming candidate walk: head parts decide retryability before output flows. */
export async function doStreamFallback(
  ctx: FallbackContext,
  options: LanguageModelV3CallOptions,
): Promise<LanguageModelV3StreamResult> {
  const { onAttemptFailed, onModelSelected } = ctx;
      const turnSignal = turnSignalFor(ctx, options);
      let remaining = candidatesFor(ctx.modelIds, ctx.maxAttempts, ctx.preferredModelId);
      let lastError: unknown = null;
      let attemptsUsed = 0;
      let routingFailures = 0;

      while (remaining.length > 0 && attemptsUsed < ctx.maxAttempts) {
        turnSignal?.throwIfAborted();
        const candidate = remaining.shift() as `${string}:${string}`;
        const selected = parseModelId(candidate);
        if (ctx.coolingProviders.has(selected.provider)) {
          console.warn(
            `[ai-fallback] Skipping model on a cooling provider (no attempt consumed): model="${candidate}"`,
          );
          onAttemptFailed?.(selected, new Error("provider auth cooldown"));
          routingFailures += 1;
          reportRoutingEvent(ctx, {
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
            reportRoutingEvent(ctx, {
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

        const reservation = await reserveCandidate(ctx, candidate);
        if (!reservation) {
          const refusal = new Error(
            `No capacity available for ${candidate} (reserved by another request).`,
          );
          lastError = refusal;
          // The turn is served by a later candidate, but the attempt trail
          // should record why this one was skipped.
          onAttemptFailed?.(selected, refusal);
          routingFailures += 1;
          reportRoutingEvent(ctx, {
            selected,
            eventType: "attempt_failed",
            reason: "capacity",
            attempt: routingFailures,
          });
          continue;
        }

        const startedAt = Date.now();
        const { callOptions, cleanup } = attemptOptions(ctx, options, selected, turnSignal);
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
              if (ctx.preferredModelId === candidate) ctx.preferredModelId = undefined;
            },
            () => turnSignal?.aborted === true,
          );

          if (routingFailures > 0) {
            reportRoutingEvent(ctx, {
              selected,
              eventType: "fallback_selected",
              latencyMs: Date.now() - startedAt,
              attempt: routingFailures + 1,
            });
          }
          onModelSelected?.(selected);
          ctx.preferredModelId = candidate;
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
              reportRoutingEvent(ctx, {
                selected,
                eventType: "attempt_failed",
                ...failure,
              }),
          );
          if (!outcome.advance) throw error;
          if (outcome.dead) continue;
          if (outcome.providerCooled) {
            ctx.coolingProviders.add(selected.provider);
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
}
