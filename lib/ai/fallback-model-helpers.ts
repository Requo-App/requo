import "server-only";

import type { LanguageModelV3CallOptions } from "@ai-sdk/provider";
import { after } from "next/server";

import {
  reserveModelCapacity,
  type ModelCapacityReservation,
} from "@/lib/ai/capacity-selector";
import { logAiRoutingEvent } from "@/lib/ai/routing-events";

import type { FallbackModelSelected } from "./fallback-model-candidates";
import type { FallbackContext } from "./fallback-model-context";

  export function reportRoutingEvent(
    ctx: FallbackContext,
    input: {
    selected: FallbackModelSelected;
    eventType: "attempt_failed" | "fallback_selected";
    reason?: string | null;
    statusCode?: number | null;
    latencyMs?: number | null;
    attempt?: number;
  }) {
    const { telemetry, routingCorrelationId } = ctx;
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

  export function turnSignalFor(
    ctx: FallbackContext,
    options: LanguageModelV3CallOptions,
  ): AbortSignal | undefined {
    if (!ctx.opts.deadlineMs || ctx.opts.deadlineMs <= 0) {
      return options.abortSignal;
    }
    const deadline = AbortSignal.timeout(ctx.opts.deadlineMs);
    return options.abortSignal
      ? AbortSignal.any([options.abortSignal, deadline])
      : deadline;
  }

  export function attemptOptions(
    ctx: FallbackContext,
    options: LanguageModelV3CallOptions,
    selected: FallbackModelSelected,
    turnSignal: AbortSignal | undefined,
  ): { callOptions: LanguageModelV3CallOptions; cleanup: () => void } {
    const timeoutMs = ctx.opts.getTimeoutMs?.(selected);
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

  export async function reserveCandidate(
    ctx: FallbackContext,
    candidate: `${string}:${string}`,
  ): Promise<ModelCapacityReservation | null> {
    try {
      return await reserveModelCapacity(candidate, ctx.estimatedTokens ?? 0);
    } catch (error) {
      console.warn("[ai-fallback] Capacity reservation failed:", error);
      return null;
    }
  }
