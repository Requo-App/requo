/**
 * Fallback candidate selection: model-id parsing, candidate filtering,
 * context-window lookups, and oversized-payload reordering.
 */
import "server-only";

import { wrapLanguageModel } from "ai";
import type {
  LanguageModelV3,
} from "@ai-sdk/provider";

import { registry } from "@/lib/ai/registry";
import { stripReasoningMiddleware } from "@/lib/ai/strip-reasoning-middleware";
import type { AiRoutingTelemetry } from "@/lib/ai/types";
import { getCatalogEntry } from "@/lib/ai/catalog";

// ---------------------------------------------------------------------------
// Fallback Language Model — cross-model resilience that preserves streaming
//

export type FallbackAttemptTrailEntry = {
  modelId: string;
  reason: string;
};

export type FallbackModelSelected = {
  modelId: `${string}:${string}`;
  provider: string;
  model: string;
};

export type FallbackModelOptions = {
  modelIds: `${string}:${string}`[];
  /**
   * Explicit attempt budget, passed from each orchestrator so how many
   * providers a turn will try is visible rather than inherited from a
   * default. Defaults to 5 for chat-shaped work.
   */
  maxAttempts?: number;
  /** Preflight token estimate, reserved before each dispatch. */
  estimatedTokens?: number;
  /** Per-candidate timeout through generation or the first stream head. */
  getTimeoutMs?: (selected: FallbackModelSelected) => number;
  /**
   * End-to-end budget for one model step, including stream consumption.
   * The router supplies its own turn signal for its streaming path; the chat
   * wrapper uses this to bound each tool step.
   */
  deadlineMs?: number;
  onModelSelected?: (selected: FallbackModelSelected) => void;
  onAttemptFailed?: (selected: FallbackModelSelected, error: unknown) => void;
  /**
   * Enables persisted routing diagnostics. When present, every failed
   * candidate and every post-failure serving model is written to
   * `ai_routing_events` with this correlation ID and no prompt/response text.
   */
  telemetry?: AiRoutingTelemetry;
};

export function parseModelId(modelId: `${string}:${string}` | string): FallbackModelSelected {
  const colonIndex = modelId.indexOf(":");
  if (colonIndex < 0) {
    return {
      modelId: modelId as `${string}:${string}`,
      provider: modelId,
      model: modelId,
    };
  }
  return {
    modelId: modelId as `${string}:${string}`,
    provider: modelId.slice(0, colonIndex),
    model: modelId.slice(colonIndex + 1),
  };
}

export function candidatesFor(
  modelIds: `${string}:${string}`[],
  maxAttempts: number,
  preferredModelId?: `${string}:${string}`,
): `${string}:${string}`[] {
  // maxAttempts bounds non-dead attempts; dead identifiers are filtered at
  // request time (they cost nothing) so the slice is only a soft cap. Return
  // a fresh list every call: the loop drains it with `shift()`, and the same
  // wrapper serves every step of a turn — returning the live `modelIds`
  // reference would leave later steps with an empty candidate list and fail
  // the turn with "All fallback models failed."
  if (maxAttempts <= 0) return [];
  if (!preferredModelId || !modelIds.includes(preferredModelId)) {
    return [...modelIds];
  }
  return [
    preferredModelId,
    ...modelIds.filter((modelId) => modelId !== preferredModelId),
  ];
}

export function contextWindowOf(modelId: string): number {
  try {
    return getCatalogEntry(modelId)?.contextWindow ?? 0;
  } catch {
    return 0;
  }
}

/**
 * Resolve a candidate into a call-ready model.
 *
 * The reasoning strip is applied here rather than in the registry so it
 * covers every candidate a turn may reach: a step that a reasoning-capable
 * provider served can be followed by a step served by one that rejects
 * `reasoning_content`, and the replayed prompt has to satisfy both.
 */
export function candidateModel(candidate: `${string}:${string}`): LanguageModelV3 {
  return wrapLanguageModel({
    model: registry.languageModel(candidate),
    middleware: stripReasoningMiddleware,
  });
}

/** Prefer larger-context candidates after an oversized failure. */
export function reorderForOversized(
  remaining: Array<`${string}:${string}`>,
  failedContext: number,
): Array<`${string}:${string}`> {
  return [...remaining].sort((a, b) => {
    const aLarger = contextWindowOf(a) > failedContext ? 0 : 1;
    const bLarger = contextWindowOf(b) > failedContext ? 0 : 1;
    if (aLarger !== bLarger) return aLarger - bLarger;
    return contextWindowOf(b) - contextWindowOf(a);
  });
}
