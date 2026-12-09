/**
 * Quote status classification shared across features.
 *
 * Was duplicated verbatim in `features/quote-discussions/utils.ts` and
 * `features/follow-ups/mutations.ts`. Lives in lib because both features
 * (and future callers) need the terminal-status rule without importing
 * across feature boundaries.
 */

/** Quote statuses that end the customer-response window. */
const terminalQuoteStatuses: readonly string[] = [
  "accepted",
  "rejected",
  "expired",
  "voided",
];

export function isTerminalQuoteStatus(status: string): boolean {
  return terminalQuoteStatuses.includes(status);
}
