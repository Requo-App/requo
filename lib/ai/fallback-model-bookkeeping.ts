/**
 * Fallback attempt bookkeeping: failure reporting, usage extraction, and
 * best-effort telemetry/cooldown writes that must never throw.
 */
import "server-only";

import type {
  LanguageModelV3Usage,
} from "@ai-sdk/provider";

import {
  markModelDead,
  markModelExhausted,
  recordModelFailure,
  type ModelCapacityReservation,
} from "@/lib/ai/capacity-selector";
import {
  classifyProviderFailure,
  getSanitizedErrorInfo,
} from "@/lib/ai/errors";

import type {
  FallbackModelOptions,
  FallbackModelSelected,
} from "./fallback-model-candidates";

// ---------------------------------------------------------------------------
// Fallback Language Model — cross-model resilience that preserves streaming
//

export type AttemptOutcome = {
  advance: boolean;
  countsAttempt: boolean;
  oversized: boolean;
  dead: boolean;
  /**
   * The failure was an account-wide auth rejection. Every model behind that
   * credential will fail the same way, so the chain skips the rest of them.
   */
  providerCooled: boolean;
};

export type RoutingFailureRecord = {
  reason: string;
  statusCode: number | null;
  latencyMs: number;
  attempt: number;
};

export type ReportRoutingFailure = (failure: RoutingFailureRecord) => void;

export async function safeBookkeeping(value: Promise<unknown>): Promise<void> {
  try {
    await value;
  } catch (error) {
    console.warn("[ai-fallback] Capacity bookkeeping failed:", error);
  }
}

export function usageFromProvider(
  usage: LanguageModelV3Usage | undefined,
): { inputTokens: number; outputTokens: number } | undefined {
  if (!usage) return undefined;
  const input = usage.inputTokens?.total;
  const output = usage.outputTokens?.total;
  if (typeof input !== "number" && typeof output !== "number") {
    return undefined;
  }
  return {
    inputTokens: typeof input === "number" ? Math.max(0, input) : 0,
    outputTokens: typeof output === "number" ? Math.max(0, output) : 0,
  };
}

export async function noteAttemptFailed(
  modelId: `${string}:${string}`,
  selected: FallbackModelSelected,
  error: unknown,
  reservation: ModelCapacityReservation,
  onAttemptFailed: FallbackModelOptions["onAttemptFailed"],
  turnAborted: boolean,
  latencyMs: number,
  attempt: number,
  onRoutingFailure?: ReportRoutingFailure,
): Promise<AttemptOutcome> {
  const info = getSanitizedErrorInfo(error);
  const classification = classifyProviderFailure(error, { turnAborted });
  console.warn(
    `[ai-fallback] Attempt failed: model="${modelId}" kind=${classification.kind} status=${info.statusCode ?? "N/A"} retryable=${info.retryable} message="${info.message}"`,
  );
  onAttemptFailed?.(selected, error);
  onRoutingFailure?.({
    reason: classification.kind,
    statusCode: info.statusCode,
    latencyMs,
    attempt,
  });

  if (classification.kind !== "cancelled") {
    void recordModelFailure(modelId, classification.kind).catch(() => {});
  }

  try {
    if (classification.markModelDead) {
      await markModelDead(modelId);
      await reservation.rollback();
    } else if (classification.keepTokenEstimate) {
      // The provider may already have processed the request (timeout, 5xx,
      // network loss): keep the conservative token hold.
      await reservation.settle();
    } else {
      // Explicit refusal before generation: the request still counts, but the
      // token hold is released for another attempt.
      await reservation.releaseTokens();
    }
  } catch (markError) {
    console.warn("[ai-fallback] Failed to settle reservation:", markError);
  }

  if (classification.cooldown !== "none") {
    try {
      await markModelExhausted(modelId, error, { turnAborted });
    } catch (markError) {
      console.warn("[ai-fallback] Failed to mark model exhausted:", markError);
    }
  }

  return {
    advance: classification.advance,
    countsAttempt: classification.countsAttempt,
    oversized: classification.kind === "oversized",
    dead: classification.markModelDead,
    providerCooled: classification.cooldown === "provider",
  };
}

