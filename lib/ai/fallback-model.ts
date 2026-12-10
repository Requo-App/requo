import "server-only";

import type {
  LanguageModelV3,
} from "@ai-sdk/provider";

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
import type { FallbackModelOptions } from "./fallback-model-candidates";
import { createFallbackContext } from "./fallback-model-context";
import { doGenerateFallback } from "./fallback-model-generate";
import { doStreamFallback } from "./fallback-model-do-stream";

export function createFallbackLanguageModel(
  opts: FallbackModelOptions,
): LanguageModelV3 {
  const ctx = createFallbackContext(opts);

  if (ctx.modelIds.length === 0) {
    throw new Error("createFallbackLanguageModel requires at least one modelId");
  }

  return {
    specificationVersion: "v3",
    provider: "fallback",
    modelId: ctx.modelIds[0],
    supportedUrls: {},
    doGenerate: (options) => doGenerateFallback(ctx, options),
    doStream: (options) => doStreamFallback(ctx, options),
  };
}

export type { FallbackAttemptTrailEntry } from "./fallback-model-candidates";
