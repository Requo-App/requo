/** Message-pattern catalogues for AI provider error classification. */
import "server-only";
export const RETRYABLE_STATUS_CODES = new Set([
  408, // timeout
  409, // conflict/capacity
  413, // payload too large (Groq returns this for TPM overflows on large prompts)
  429, // rate limit
  500, // server error
  502, // bad gateway
  503, // service unavailable
  504, // gateway timeout
]);

export const NETWORK_ERROR_PATTERNS = [
  "econnrefused",
  "econnreset",
  "etimedout",
  "enotfound",
  "epipe",
  "fetch failed",
  "network error",
  "socket hang up",
  "aborterror",
  "the operation was aborted",
  "signal timed out",
];

/**
 * Message fragments that indicate a retryable capacity/quota problem even
 * when the status code is missing or ambiguous.
 *
 * NOTE: context-length / request-too-large fragments are deliberately NOT
 * here — they are oversized payloads (see OVERSIZED_MESSAGE_PATTERNS) and
 * must route to shrink-or-escalate, not plain rotation.
 *
 * NOTE: unsupported-property rejections (`reasoning_content`,
 * `is unsupported`) are deliberately NOT here either. They are prompt-shape
 * problems, not capacity problems, so classifying them as retryable put a
 * healthy model on a capacity cooldown. The prompt is kept portable by
 * `stripReasoningMiddleware` in `lib/ai/fallback-model.ts`; if one still
 * lands it advances as a non-retryable error without poisoning the counters.
 */
export const RETRYABLE_MESSAGE_PATTERNS = [
  "rate_limit_exceeded",
  "rate limit exceeded",
  "rate limit",
  "rate-limit",
  "too many requests",
  "quota exceeded",
  "quota_exceeded",
  "tokens per minute",
  "tpm",
  "capacity",
  "overloaded",
  "service unavailable",
  "model_overloaded",
];

/**
 * The same payload fails identically on the next model — route to a
 * higher-context candidate or compaction, not a plain rotation.
 */
export const OVERSIZED_MESSAGE_PATTERNS = [
  "request too large",
  "too many tokens",
  "context length",
  "context_length",
  "maximum context",
  "max_tokens_exceeded",
  "input too long",
  "prompt too long",
  "exceeds the maximum",
  "context window",
];

/** Authentication / authorisation failures scope to the provider, not a model. */
export const AUTH_MESSAGE_PATTERNS = [
  "invalid api key",
  "incorrect api key",
  "unauthorized",
  "permission denied",
  "authentication",
  "not authorized",
  "forbidden",
  "api key",
  "access denied",
];

/** Provider safety refusals: another provider may answer the same prompt. */
export const CONTENT_BLOCKED_MESSAGE_PATTERNS = [
  "safety",
  "content policy",
  "content_policy",
  "content filter",
  "moderation",
  "harmful",
  "responsible ai",
  "recitation",
  "prohibited",
  "blocked by",
];

/** Request-shape failures that are not capacity problems. */
export const REQUEST_INVALID_MESSAGE_PATTERNS = [
  "unsupported",
  "not supported",
  "invalid argument",
  "invalid request",
  "bad request",
  "malformed",
  "schema",
  "reasoning_content",
  "unknown field",
  "unexpected field",
];

/** A model identifier the provider no longer serves (404 / not-found). */
export const MODEL_NOT_FOUND_PATTERNS = [
  "model_not_found",
  "model not found",
  "model does not exist",
  "no such model",
  "unknown model",
  "invalid model",
  "model_not_available",
  "not a valid model",
  "does not exist",
];

export const DAY_SCOPE_PATTERNS = [
  "daily",
  "per day",
  "per-day",
  "rpd",
  "tpd",
  "day quota",
  "daily quota",
  "quota per day",
  "requests per day",
  "tokens per day",
  "monthly",
  "per month",
  "neurons",
  "neuron",
];

/**
 * Scope the exhaustion cooldown to the limit that tripped: a refusal naming
 * a daily quota cools down until the day boundary, a per-minute limit cools
 * down for a minute only.
 */
