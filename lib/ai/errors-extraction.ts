/** Error-payload extraction: status codes, retry-after, and message text. */
import { NETWORK_ERROR_PATTERNS } from "./errors-patterns";
import "server-only";
export function collectErrorText(error: unknown): string {
  const direct =
    error instanceof Error ? error.message : typeof error === "string" ? error : "";

  let nested = "";

  if (typeof error === "object" && error !== null) {
    const errWithError = error as { error?: { message?: unknown } };

    if (typeof errWithError.error?.message === "string") {
      nested = errWithError.error.message;
    }

    const errWithBody = error as { body?: unknown; responseBody?: unknown; data?: { message?: unknown } };

    if (typeof errWithBody.body === "string") {
      nested += ` ${errWithBody.body}`;
    }

    // Vercel AI SDK errors include responseBody and data.message
    if (typeof errWithBody.responseBody === "string") {
      nested += ` ${errWithBody.responseBody}`;
    }

    if (typeof errWithBody.data?.message === "string") {
      nested += ` ${errWithBody.data.message}`;
    }
  }

  return `${direct} ${nested}`.toLowerCase();
}

/**
 * Detects retryable capacity/rate-limit errors by message content.
 * Used as a safety net when a provider returns a non-standard status code
 * (e.g., Groq sometimes wraps TPM overflows in a 400/413 with a JSON body).
 */

export function extractStatusCode(error: unknown): number | null {
  if (typeof error !== "object" || error === null) {
    return null;
  }

  // Groq SDK uses `status`, OpenRouter SDK uses `statusCode`
  for (const key of ["status", "statusCode", "httpCode", "code"] as const) {
    if (key in error) {
      const value = (error as Record<string, unknown>)[key];

      if (typeof value === "number" && value >= 100 && value < 600) {
        return value;
      }
    }
  }

  // Gemini wraps errors in an `error` object sometimes
  if ("error" in error) {
    const inner = (error as { error: unknown }).error;

    return extractStatusCode(inner);
  }

  return null;
}

export function extractRetryAfterMs(error: unknown, maxMs = 5_000): number | null {
  if (typeof error !== "object" || error === null) {
    return null;
  }

  // Some SDKs expose response headers
  const headers =
    "headers" in error
      ? (error as { headers: unknown }).headers
      : "response" in error &&
          typeof (error as { response: unknown }).response === "object" &&
          (error as { response: { headers?: unknown } }).response !== null
        ? (error as { response: { headers: unknown } }).response.headers
        : null;

  if (!headers) {
    return null;
  }

  let retryAfter: string | null = null;

  if (typeof headers === "object" && headers !== null) {
    if ("get" in headers && typeof (headers as { get: unknown }).get === "function") {
      retryAfter = (headers as { get: (key: string) => string | null }).get("retry-after");
    } else if ("retry-after" in headers) {
      const raw = (headers as Record<string, unknown>)["retry-after"];
      retryAfter = typeof raw === "string" ? raw : null;
    }
  }

  if (!retryAfter) {
    return null;
  }

  // retry-after can be seconds (integer) or an HTTP-date
  const seconds = Number(retryAfter);

  if (!Number.isNaN(seconds) && seconds > 0) {
    return Math.min(seconds * 1_000, maxMs);
  }

  // Try parsing as date
  const date = new Date(retryAfter);

  if (!Number.isNaN(date.getTime())) {
    const delayMs = date.getTime() - Date.now();
    return delayMs > 0 ? Math.min(delayMs, maxMs) : null;
  }

  return null;
}

export function isNetworkError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();

  return NETWORK_ERROR_PATTERNS.some((pattern) => message.includes(pattern));
}

