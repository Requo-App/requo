/** Quote id/token/route-param schemas and the dashboard list filters. */
import { z } from "zod";

import {
  quoteRecordViews,
  quoteStatusFilterValues,
} from "@/features/quotes/types";
import {
  coercePositiveInteger,
  emptyToUndefined,
  firstString,
} from "@/lib/zod-helpers";

export const quoteIdSchema = z
  .string()
  .trim()
  .min(1, "Quote id is required.")
  .max(128, "Quote id is too long.");
export const quotePublicTokenSchema = z
  .string()
  .trim()
  .min(16, "Quote token is too short.")
  .max(128, "Quote token is too long.")
  .regex(/^[a-zA-Z0-9_-]+$/, "Enter a valid quote token.");

export const quoteRouteParamsSchema = z.object({
  id: quoteIdSchema,
});

export const quotePublicRouteParamsSchema = z.object({
  token: quotePublicTokenSchema,
});

export const quoteListFiltersSchema = z.object({
  q: z
    .preprocess(
      (value) => emptyToUndefined(firstString(value)),
      z
        .string()
        .trim()
        .max(120, "Search must be 120 characters or fewer.")
        .optional(),
    )
    .catch(undefined),
  view: z
    .preprocess(
      (value) => firstString(value) ?? "active",
      z.enum(quoteRecordViews),
    )
    .catch("active"),
  status: z
    .preprocess(
      (value) => firstString(value) ?? "all",
      z.enum(quoteStatusFilterValues),
    )
    .catch("all"),
  sort: z
    .preprocess(
      (value) => firstString(value) ?? "newest",
      z.enum(["newest", "oldest"]),
    )
    .catch("newest"),
  page: coercePositiveInteger("Page").catch(1),
});

