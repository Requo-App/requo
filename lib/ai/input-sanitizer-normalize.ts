/** Input normalization: zero-width stripping, NFKC, size cap. */

// ---------------------------------------------------------------------------
// Unicode Normalization
// ---------------------------------------------------------------------------

/**
 * Zero-width characters to strip before any further processing.
 * U+200B Zero Width Space
 * U+200C Zero Width Non-Joiner
 * U+200D Zero Width Joiner
 * U+FEFF Byte Order Mark / Zero Width No-Break Space
 * U+00AD Soft Hyphen
 */
const ZERO_WIDTH_REGEX = /[\u200B\u200C\u200D\uFEFF\u00AD]/g;

/**
 * The maximum number of characters the sanitizer inspects. The output path
 * caps its inspection for the same reason: the rejection patterns are the
 * request path's cost, and an unbounded body makes that cost unbounded too.
 */
export const MAX_SANITIZE_INPUT_CHARS = 20_000;

/**
 * Normalizes input by stripping zero-width characters and applying NFKC
 * normalization. NFKC maps Cyrillic homoglyphs and other compatibility
 * characters to their canonical ASCII equivalents.
 *
 * Exported for reuse by sanitizeKnowledgeContent and other consumers.
 */
export function normalizeInput(input: string): string {
  // Step 1: Strip zero-width characters
  const stripped = input.replace(ZERO_WIDTH_REGEX, "");
  // Step 2: Apply NFKC normalization
  return stripped.normalize("NFKC");
}

/**
 * High-confidence injection patterns that trigger immediate rejection.
 * These are normalized to case-insensitive matching with flexible whitespace.
 * Pattern matching operates on the NFKC-normalized form of the input.
 */
