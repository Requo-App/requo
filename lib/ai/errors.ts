import "server-only";

// ---------------------------------------------------------------------------
// AI Provider Error Utilities
//
// Centralizes error classification so routing can decide whether to advance
// to the next provider or stop.
//
// Retryable (advance to next provider):
//   408 timeout, 409 conflict/capacity, 413 TPM overflow on Groq,
//   429 rate limit, 500, 502, 503, 504 server errors,
//   network timeouts, connection errors, model temporarily unavailable,
//   capacity/quota messages even when the status code is ambiguous,
//   404 / model-not-found (dead catalog identifier — skipped without
//   consuming an attempt; see fallback-model.ts).
//
// Oversized (shrink-or-escalate, NOT plain rotation):
//   context-length and request-too-large messages. The same payload fails
//   identically on the next model, so these route to a higher-context
//   candidate or compaction rather than a blind retry.
//
// Non-retryable by status alone no longer ends a turn: the non-streaming
// path advances through its chain on any failure and only an exhausted
// candidate list is a failure.
// ---------------------------------------------------------------------------

import type { AiProviderName } from "@/lib/ai/types";
import {
  classifyByMessage,
  classificationFor,
  isAbortError,
  isRetryableMessage,
  type AiFailureClassification,
} from "./errors-classification";
import {
  extractRetryAfterMs,
  extractStatusCode,
  isNetworkError,
} from "./errors-extraction";
import { RETRYABLE_STATUS_CODES } from "./errors-patterns";

export {
  classifyExhaustionScope,
  isAbortError,
  isModelNotFoundError,
  isOversizedError,
  type AiFailureClassification,
  type AiFailureCooldown,
  type AiFailureKind,
} from "./errors-classification";

export class AiProviderError extends Error {
  constructor(
    public readonly provider: AiProviderName | (string & {}),
    public readonly statusCode: number | null,
    public readonly retryable: boolean,
    public readonly retryAfterMs: number | null,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "AiProviderError";
  }
}

// ---------------------------------------------------------------------------
// Extraction helpers — each SDK stores status / retry-after differently
// ---------------------------------------------------------------------------


export function classifyProviderFailure(
  error: unknown,
  options?: { turnAborted?: boolean },
): AiFailureClassification {
  if (isAbortError(error)) {
    return classificationFor(
      options?.turnAborted === false ? "timeout" : "cancelled",
      error,
      extractStatusCode(error),
    );
  }

  const statusCode = extractStatusCode(error);
  const kind = classifyByMessage(error, statusCode);
  return classificationFor(kind, error, statusCode);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Determine whether an error is a transient capacity/server condition.
 *
 * Routing no longer uses this to decide whether to advance: the fallback
 * wrapper calls `classifyProviderFailure`, because a non-retryable bad request
 * can still succeed on a different provider. This predicate remains for
 * same-provider retry logic and telemetry.
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof AiProviderError) {
    return error.retryable;
  }

  return classifyProviderFailure(error).retryable;
}

/**
 * Whether an error carries *positive evidence* of a transient condition, as
 * opposed to `isRetryableError`'s deliberate fail-safe default.
 *
 * `isRetryableError` reports unclassifiable errors as retryable so the router
 * advances to the next provider — a rotation is cheap and the alternative is
 * giving up. A same-model backoff retry is different: retrying an error we
 * cannot classify only adds latency, so it requires evidence. Network
 * failures, rate-limit/capacity messages, an explicit `retry-after`, and
 * known transient status codes all qualify.
 */
export function isTransientProviderError(error: unknown): boolean {
  if (isNetworkError(error)) return true;
  if (isRetryableMessage(error)) return true;
  if (extractRetryAfterMs(error) !== null) return true;

  const status = extractStatusCode(error);

  return status !== null && RETRYABLE_STATUS_CODES.has(status);
}

/**
 * Wrap a raw SDK error into a structured `AiProviderError`.
 * The router uses this to carry provider context through the fallback chain.
 */
export function wrapProviderError(
  provider: AiProviderName | (string & {}),
  error: unknown,
): AiProviderError {
  const statusCode = extractStatusCode(error);
  const retryable =
    isNetworkError(error) ||
    isRetryableMessage(error) ||
    (statusCode !== null ? RETRYABLE_STATUS_CODES.has(statusCode) : true);
  const retryAfterMs = extractRetryAfterMs(error);
  const message =
    error instanceof Error ? error.message : "Unknown provider error";

  return new AiProviderError(
    provider,
    statusCode,
    retryable,
    retryAfterMs,
    message,
    error,
  );
}

/**
 * Build a sanitized error summary safe for logging.
 * Never includes API keys or full prompt contents.
 */
export function getSanitizedErrorInfo(error: unknown): {
  message: string;
  statusCode: number | null;
  retryable: boolean;
} {
  if (error instanceof AiProviderError) {
    return {
      message: error.message,
      statusCode: error.statusCode,
      retryable: error.retryable,
    };
  }

  return {
    message: error instanceof Error ? error.message : "Unknown error",
    statusCode: extractStatusCode(error),
    retryable: isRetryableError(error),
  };
}

