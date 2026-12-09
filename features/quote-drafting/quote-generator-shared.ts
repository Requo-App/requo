/**
 * Grounded-draft shared primitives: caps, content hashing, the model
 * response schema (with match-type coercion), and text clamping helpers.
 */
import "server-only";

import { createHash } from "crypto";
import { z } from "zod";

import {
  type AiQuoteDraftItemReviewStatus,
} from "@/features/quote-drafting/types";

export const MAX_DRAFT_ITEMS = 30;
export const MAX_UNIT_PRICE_CENTS = 100_000_000; // $1,000,000 cap per line.
export const MAX_QUANTITY = 999_999;
export const MAX_REASON_LENGTH = 280;
export const MAX_NAME_LENGTH = 120;
export const MAX_PRICING_SOURCE_LABEL_LENGTH = 160;

/** Semantic prompt version — bump when the prompt contract changes. */
export const GROUNDED_DRAFT_PROMPT_VERSION = "grounded-draft-v2";

export const PRICED_REVIEW_STATUSES = new Set<AiQuoteDraftItemReviewStatus>([
  "matched",
  "calculated",
]);

export function contentHash(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

/**
 * Normalizes the model's claimed match type.
 *
 * Returns `null` for a missing or unrecognised value so the schema can reject
 * the response. Defaulting to `"none"` here would silently downgrade a
 * claimed "exact" match to "no candidate" and strip the price from the draft.
 */
function coerceMatchType(value: unknown): "exact" | "suggested" | "none" | null {
  if (typeof value !== "string") return null;

  switch (value.trim().toLowerCase()) {
    case "exact":
      return "exact";
    case "suggested":
      return "suggested";
    case "none":
      return "none";
    default:
      return null;
  }
}

export const groundedDraftResponseSchema = z.object({
  title: z.string().trim().min(2).max(160),
  notes: z
    .union([z.string(), z.null()])
    .transform((value) => (typeof value === "string" ? value.trim() : null))
    .optional()
    .default(null),
  rationale: z
    .union([z.string(), z.null()])
    .transform((value) => (typeof value === "string" ? value.trim() : null))
    .optional()
    .default(null),
  pricingLibraryEntryId: z
    .union([z.string(), z.null()])
    .transform((value) => (typeof value === "string" ? value.trim() : null))
    .optional()
    .default(null),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(MAX_NAME_LENGTH).optional(),
        description: z.string().trim().min(1).max(400),
        quantity: z.coerce.number().finite().positive(),
        /**
         * The model MUST return 0 here. Stage D hydration applies the saved
         * pricing-library price; any model-provided value is ignored.
         */
        unitPriceInCents: z.coerce.number().finite().nonnegative().optional().default(0),
        pricingCandidateId: z
          .union([z.string(), z.null()])
          .transform((value) => (typeof value === "string" ? value.trim() : null))
          .optional()
          .default(null),
        pricingItemId: z
          .union([z.string(), z.null()])
          .transform((value) => (typeof value === "string" ? value.trim() : null))
          .optional()
          .default(null),
        // Required on every item: a missing match type must fail the response
        // loudly rather than silently degrade a priced line to "unpriced".
        matchType: z.preprocess(
          (value) => coerceMatchType(value),
          z.enum(["exact", "suggested", "none"]),
        ),
        knowledgeCitationIds: z
          .array(z.string().trim().min(1).max(120))
          .max(6)
          .optional()
          .default([]),
        reason: z.string().trim().min(1).max(600).optional().default(""),
      }),
    )
    .min(1)
    .max(MAX_DRAFT_ITEMS),
  missingInfo: z
    .array(
      z.object({
        label: z.string().trim().min(2).max(120),
        question: z.string().trim().min(2).max(320),
        critical: z.boolean().optional().default(false),
      }),
    )
    .max(12)
    .optional()
    .default([]),
  clarificationMessage: z
    .union([z.string(), z.null()])
    .transform((value) => (typeof value === "string" ? value.trim() : null))
    .optional()
    .default(null),
});

export type RawDraftItem = z.infer<typeof groundedDraftResponseSchema>["items"][number];

export function truncate(value: string | null | undefined, limit: number) {
  const normalized = value?.replace(/\r\n?/g, "\n").trim() ?? "";

  if (!normalized) return "";

  if (normalized.length <= limit) return normalized;

  return `${normalized.slice(0, limit).trimEnd()}...`;
}

export function clampQuantity(value: number): number {
  return Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(value)));
}

export function clampPrice(value: number): number {
  return Math.min(MAX_UNIT_PRICE_CENTS, Math.max(0, Math.round(value)));
}

export function fallbackNameFromDescription(description: string) {
  const firstLine = description.split(/[\n.;:]/)[0] ?? description;

  return truncate(firstLine, MAX_NAME_LENGTH) || truncate(description, MAX_NAME_LENGTH);
}
