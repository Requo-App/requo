/** Admin AI query shared helpers: provider error truncation and inclusive date bound. */
/**
 * Admin AI queries: AI overview, requests, errors, security/routing events, providers, capacity.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

/** Provider error strings are capped at this length in admin payloads. */
const AI_ERROR_MESSAGE_MAX_LENGTH = 1024;

export function truncateAiErrorMessage(value: string | null): string | null {
  if (!value || value.length <= AI_ERROR_MESSAGE_MAX_LENGTH) {
    return value;
  }

  return value.slice(0, AI_ERROR_MESSAGE_MAX_LENGTH);
}

/** Inclusive upper bound for a `to` date filter (end of that UTC day). */
export function endOfDay(date: Date): Date {
  const end = new Date(date.getTime());
  end.setUTCHours(23, 59, 59, 999);
  return end;
}
