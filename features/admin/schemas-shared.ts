/** Admin schema shared helpers: id/confirm-token fields, plan enums, pagination and search shapes. */
/**
 * Admin console input schemas.
 *
 * Every server action and server-side list query under `features/admin/**`
 * validates its input through one of these schemas. The schemas are also
 * used to derive TypeScript input types.
 */

import { z } from "zod";

import {
  ADMIN_ACTIONS,
  ADMIN_DEFAULT_PAGE_SIZE,
  ADMIN_MAX_PAGE_SIZE,
  ADMIN_TARGET_TYPES,
} from "@/features/admin/constants";
import { planTiers, type PlanTier } from "@/lib/plans/plans";
import {
  coercePositiveInteger,
  emptyToUndefined,
  firstString,
} from "@/lib/zod-helpers";

/* ── Helpers ─────────────────────────────────────────────────────────────── */

/**
 * IDs used across the admin surface are opaque strings (Better Auth uses
 * non-UUID text ids, as do our Drizzle tables). Keep the schema strict
 * enough to reject empty / pathological inputs without overspecifying.
 */
export const adminIdSchema = z
  .string()
  .trim()
  .min(1, "An id is required.")
  .max(256, "That id is too long.");

/** Short-lived password re-confirmation token issued via `confirm.ts`. */
export const adminConfirmTokenSchema = z
  .string()
  .trim()
  .min(16, "Confirmation token is invalid.")
  .max(512, "Confirmation token is invalid.");

/** Zod enums derived from DB / domain constants. */
export const businessPlanSchema = z.enum(planTiers);
export const paidPlanSchema = businessPlanSchema.refine(
  (plan): plan is Exclude<PlanTier, "free"> => plan !== "free",
  "Choose a paid plan (pro or business).",
);

export const adminActionSchema = z.enum(ADMIN_ACTIONS);
export const adminTargetTypeSchema = z.enum(ADMIN_TARGET_TYPES);

/* ── Shared list / pagination helpers ────────────────────────────────────── */

export const paginationShape = {
  page: coercePositiveInteger("Page").catch(1),
  pageSize: z
    .preprocess(
      (value) => {
        const normalized = firstString(value);

        if (normalized == null || normalized === "") {
          return ADMIN_DEFAULT_PAGE_SIZE;
        }

        if (typeof normalized === "number") {
          return normalized;
        }

        if (typeof normalized !== "string") {
          return ADMIN_DEFAULT_PAGE_SIZE;
        }

        const trimmed = normalized.trim();
        return trimmed ? Number(trimmed) : ADMIN_DEFAULT_PAGE_SIZE;
      },
      z
        .number()
        .int("Page size must be a whole number.")
        .min(1, "Page size must be at least 1.")
        .max(
          ADMIN_MAX_PAGE_SIZE,
          `Page size must be ${ADMIN_MAX_PAGE_SIZE} or fewer.`,
        ),
    )
    .catch(ADMIN_DEFAULT_PAGE_SIZE),
} as const;

/**
 * Free-text search param.
 *
 * The admin filter UIs write `q` — matching the rest of the app's list
 * toolbars — while `search` is kept as an alias so previously bookmarked
 * admin URLs keep working. {@link normalizeSearchAlias} collapses the pair
 * before validation so every list-filter schema exposes a single `search`
 * field.
 */
const searchValueSchema = z
  .preprocess(
    (value) => emptyToUndefined(firstString(value)),
    z
      .string()
      .trim()
      .max(120, "Search must be 120 characters or fewer.")
      .optional(),
  )
  .catch(undefined);

export const searchQueryShape = {
  search: searchValueSchema,
} as const;

/**
 * Map `q` onto `search` on the raw search-params object.
 *
 * Runs as a `z.preprocess` step so `q` never appears on a parsed filter
 * object: callers only ever read `search`.
 *
 * `q` wins over the legacy `search` alias. The filter UI writes only `q`
 * and preserves every other param, so a bookmarked URL carrying
 * `?search=acme` would otherwise shadow the query the user just typed and
 * the list would never change.
 */
export function normalizeSearchAlias(input: unknown): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return input;
  }

  const record = input as Record<string, unknown>;

  if (record.q != null) {
    return { ...record, search: record.q };
  }

  return input;
}
