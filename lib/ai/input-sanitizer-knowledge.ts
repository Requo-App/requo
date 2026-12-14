import "server-only";

import { normalizeInput } from "./input-sanitizer-normalize";
import {
  REJECTION_PATTERNS,
  SANITIZATION_PATTERNS,
} from "./input-sanitizer-patterns";
import type { SanitizationResult } from "./input-sanitizer";

/**
 * Sanitizes knowledge content (title + content) before persistence.
 *
 * Prevents RAG poisoning by scanning both title and content fields for
 * injection patterns. Uses the same normalization pipeline as chat input.
 *
 * Returns:
 * - `rejected` if high-confidence injection patterns are found in title or content
 * - `sanitized` if low-confidence patterns were stripped (logs "knowledge_sanitized" event)
 * - `clean` if no patterns were detected
 */
export function sanitizeKnowledgeContent(
  title: string,
  content: string,
): SanitizationResult {
  try {
    // Normalize both fields: strip zero-width chars + NFKC normalization
    const normalizedTitle = normalizeInput(title || "");
    const normalizedContent = normalizeInput(content || "");

    const matchedPatterns: string[] = [];

    // Check rejection patterns against both normalized title and content
    for (const { pattern, name } of REJECTION_PATTERNS) {
      pattern.lastIndex = 0;
      if (pattern.test(normalizedTitle)) {
        matchedPatterns.push(name);
      }
      pattern.lastIndex = 0;
      if (pattern.test(normalizedContent)) {
        if (!matchedPatterns.includes(name)) {
          matchedPatterns.push(name);
        }
      }
    }

    if (matchedPatterns.length > 0) {
      return {
        status: "rejected",
        output: "",
        title: "",
        content: "",
        patterns: Array.from(new Set(matchedPatterns)),
      };
    }

    // Check sanitization patterns against both normalized title and content
    let sanitizedTitle = normalizedTitle;
    let sanitizedContent = normalizedContent;
    const sanitizedPatterns: string[] = [];

    for (const { pattern, name } of SANITIZATION_PATTERNS) {
      // Check and strip from title
      pattern.lastIndex = 0;
      if (pattern.test(sanitizedTitle)) {
        if (!sanitizedPatterns.includes(name)) {
          sanitizedPatterns.push(name);
        }
        pattern.lastIndex = 0;
        sanitizedTitle = sanitizedTitle.replace(pattern, "");
      }

      // Check and strip from content
      pattern.lastIndex = 0;
      if (pattern.test(sanitizedContent)) {
        if (!sanitizedPatterns.includes(name)) {
          sanitizedPatterns.push(name);
        }
        pattern.lastIndex = 0;
        sanitizedContent = sanitizedContent.replace(pattern, "");
      }
    }

    if (sanitizedPatterns.length > 0) {
      // Log security event for knowledge sanitization
      console.warn(
        `[input-sanitizer] knowledge_sanitized: patterns stripped from knowledge content`,
        { patterns: sanitizedPatterns },
      );

      return {
        status: "sanitized",
        output: sanitizedContent.trim(),
        title: sanitizedTitle.trim(),
        content: sanitizedContent.trim(),
        patterns: Array.from(new Set(sanitizedPatterns)),
      };
    }

    return {
      status: "clean",
      output: normalizedContent,
      title: normalizedTitle,
      content: normalizedContent,
      patterns: [],
    };
  } catch {
    // Fail-closed: reject the content on unexpected errors
    return {
      status: "rejected",
      output: "",
      title: "",
      content: "",
      patterns: ["processing_error"],
    };
  }
}

