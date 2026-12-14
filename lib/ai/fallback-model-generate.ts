import "server-only";

import type {
  LanguageModelV3CallOptions,
  LanguageModelV3GenerateResult,
} from "@ai-sdk/provider";

import {
  isModelDead,
  recordModelSuccess,
} from "@/lib/ai/capacity-selector";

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
  usageFromProvider,
} from "./fallback-model-bookkeeping";
import type { FallbackContext } from "./fallback-model-context";
import {
  attemptOptions,
  reportRoutingEvent,
  reserveCandidate,
  turnSignalFor,
} from "./fallback-model-helpers";

/** Non-streaming candidate walk: immediate failures retry on the next candidate. */
export async function doGenerateFallback(
  ctx: FallbackContext,
  options: LanguageModelV3CallOptions,
): Promise<LanguageModelV3GenerateResult> {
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
          const result = await model.doGenerate(callOptions);
          await safeBookkeeping(
            reservation.settle(usageFromProvider(result.usage)),
          );
          void recordModelSuccess(candidate, Date.now() - startedAt).catch(
            () => {},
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
              reportRoutingEvent(ctx, {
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
        } finally {
          cleanup();
        }
      }

      throw lastError instanceof Error
        ? lastError
        : new Error("All fallback models failed.");
}
