/**
 * AI Input Sanitizer
 *
 * Detects and neutralizes prompt injection attempts in user input before it
 * reaches the AI provider. Supports per-conversation lockout via Cache Layer.
 *
 * Processing pipeline:
 * 1. (If conversationId) Check injection counter — lock if >= 3
 * 2. Strip zero-width characters (U+200B, U+200C, U+200D, U+FEFF, U+00AD)
 * 3. Apply NFKC normalization (maps homoglyphs to ASCII equivalents)
 * 4. Execute pattern matching against the normalized result
 * 5. (If conversationId) Increment counter on "rejected" or "sanitized"
 *
 * Performance target: <5ms per input for pattern matching (cache ops are async).
 */

import { cacheLayer } from "@/lib/ai/cache-layer";

import { MAX_SANITIZE_INPUT_CHARS, normalizeInput } from "./input-sanitizer-normalize";
import {
  REJECTION_PATTERNS,
  SANITIZATION_PATTERNS,
} from "./input-sanitizer-patterns";
import { incrementLockoutCounter, LOCKOUT_THRESHOLD } from "./input-sanitizer-lockout";

export { MAX_SANITIZE_INPUT_CHARS, normalizeInput } from "./input-sanitizer-normalize";
export { sanitizeKnowledgeContent } from "./input-sanitizer-knowledge";

export interface SanitizationResult {
  status: "clean" | "sanitized" | "rejected" | "locked";
  /**
   * The sanitized single-field output. For callers that only have one piece
   * of text this is the content; `title`/`content` carry the split fields.
   */
  output: string;
  /** Sanitized title, when the caller supplied one. */
  title?: string;
  /** Sanitized content, when the caller supplied one. */
  content?: string;
  patterns: string[]; // matched patterns if any
}

export async function sanitizeAiInput(
  input: string,
  conversationId?: string,
): Promise<SanitizationResult> {
  // Reject oversized input before trimming, normalization, or pattern matching.
  // Returning a prefix would let importers silently extract partial documents.
  if (input && input.length > MAX_SANITIZE_INPUT_CHARS) {
    return {
      status: "rejected",
      output: "",
      title: "",
      content: "",
      patterns: ["input_truncated"],
    };
  }

  try {
    // Step 1: Check lockout counter if conversationId is provided
    if (conversationId) {
      try {
        const counter = await cacheLayer.get<number>(`inj:${conversationId}`);
        if (counter !== null && counter >= LOCKOUT_THRESHOLD) {
          return {
            status: "locked",
            output: "",
            title: "",
            content: "",
            patterns: ["conversation_locked"],
          };
        }
      } catch {
        // Cache Layer unavailable: skip lockout check, log warning
        console.warn(
          "[input-sanitizer] Failed to check lockout counter, skipping lockout check",
        );
      }
    }

    // Handle empty/null input
    if (!input || input.trim().length === 0) {
      return {
        status: "clean",
        output: input || "",
        title: "",
        content: input || "",
        patterns: [],
      };
    }

    // Normalize input: strip zero-width chars + NFKC normalization.
    const normalized = normalizeInput(input);

    const matchedPatterns: string[] = [];

    // Check rejection patterns against the normalized form
    for (const { pattern, name } of REJECTION_PATTERNS) {
      // Reset lastIndex for patterns with global flag
      pattern.lastIndex = 0;
      if (pattern.test(normalized)) {
        matchedPatterns.push(name);
      }
    }

    if (matchedPatterns.length > 0) {
      // Increment lockout counter on rejection
      if (conversationId) {
        await incrementLockoutCounter(conversationId);
      }
      return {
        status: "rejected",
        output: "",
        title: "",
        content: "",
        patterns: Array.from(new Set(matchedPatterns)),
      };
    }

    // Check sanitization patterns against the normalized form
    let sanitizedOutput = normalized;
    const sanitizedPatterns: string[] = [];

    for (const { pattern, name } of SANITIZATION_PATTERNS) {
      // Reset lastIndex for global patterns
      pattern.lastIndex = 0;
      if (pattern.test(sanitizedOutput)) {
        sanitizedPatterns.push(name);
        // Reset again before replace
        pattern.lastIndex = 0;
        sanitizedOutput = sanitizedOutput.replace(pattern, "");
      }
    }

    if (sanitizedPatterns.length > 0) {
      // Increment lockout counter on sanitization
      if (conversationId) {
        await incrementLockoutCounter(conversationId);
      }
      return {
        status: "sanitized",
        output: sanitizedOutput.trim(),
        title: "",
        content: sanitizedOutput.trim(),
        patterns: Array.from(new Set(sanitizedPatterns)),
      };
    }

    return {
      status: "clean",
      output: normalized,
      title: "",
      content: normalized,
      patterns: [],
    };
  } catch {
    // Catch unexpected errors (e.g., catastrophic backtracking)
    // Fail-closed: reject the input
    return {
      status: "rejected",
      output: "",
      title: "",
      content: "",
      patterns: ["processing_error"],
    };
  }
}

// ---------------------------------------------------------------------------
// Lockout Counter Helpers
// ---------------------------------------------------------------------------

