/** Admin list/filter input schemas for every console list surface. */
/**
 * Admin console input schemas.
 *
 * Every server action and server-side list query under `features/admin/**`
 * validates its input through one of these schemas. The schemas are also
 * used to derive TypeScript input types.
 */

import { z } from "zod";

import {
  ADMIN_AI_PROVIDERS,
  ADMIN_AUDIT_PAGE_SIZE,
  ADMIN_MAX_PAGE_SIZE,
} from "@/features/admin/constants";
import {
  emailProviders,
  emailTypes,
  emailOutboxStatuses,
} from "@/lib/db/schema/email";
import { inquiryStatuses } from "@/features/inquiries/types";
import { quoteStatuses } from "@/features/quotes/types";
import { invoiceStatuses } from "@/features/invoices/types";
import {
  ADMIN_USAGE_BUSINESS_RESOURCES,
} from "@/features/admin/types";
import {
  emptyToUndefined,
  firstString,
} from "@/lib/zod-helpers";
import {
  adminActionSchema,
  adminIdSchema,
  adminTargetTypeSchema,
  businessPlanSchema,
  normalizeSearchAlias,
  paginationShape,
  searchQueryShape,
} from "./schemas-shared";
/* ── List / filter inputs ────────────────────────────────────────────────── */

const adminUserStatusFilterSchema = z.enum([
  "all",
  "verified",
  "unverified",
  "suspended",
]);

export const adminUsersListFiltersSchema = z.preprocess(
  normalizeSearchAlias,
  z.object({
    status: z
      .preprocess(
        (value) => emptyToUndefined(firstString(value)),
        adminUserStatusFilterSchema.optional(),
      )
      .catch("all" as const),
    ...searchQueryShape,
    ...paginationShape,
  }),
);

export const adminBusinessesListFiltersSchema = z.preprocess(
  normalizeSearchAlias,
  z.object({
    plan: z
      .preprocess(
        (value) => emptyToUndefined(firstString(value)),
        businessPlanSchema.optional(),
      )
      .catch(undefined),
    ...searchQueryShape,
    ...paginationShape,
  }),
);

export const adminInquiriesListFiltersSchema = z.preprocess(
  normalizeSearchAlias,
  z.object({
    status: z
      .preprocess(
        (value) => emptyToUndefined(firstString(value)),
        z.enum(inquiryStatuses).optional(),
      )
      .catch(undefined),
    ...searchQueryShape,
    ...paginationShape,
  }),
);

export const adminQuotesListFiltersSchema = z.preprocess(
  normalizeSearchAlias,
  z.object({
    status: z
      .preprocess(
        (value) => emptyToUndefined(firstString(value)),
        z.enum(quoteStatuses).optional(),
      )
      .catch(undefined),
    ...searchQueryShape,
    ...paginationShape,
  }),
);

export const adminInvoicesListFiltersSchema = z.preprocess(
  normalizeSearchAlias,
  z.object({
    status: z
      .preprocess(
        (value) => emptyToUndefined(firstString(value)),
        z.enum(invoiceStatuses).optional(),
      )
      .catch(undefined),
    ...searchQueryShape,
    ...paginationShape,
  }),
);

/** Parse an optional `YYYY-MM-DD` date param, tolerating garbage. */
function toOptionalDate(value: unknown): Date | undefined {
  const first = firstString(value);

  if (typeof first !== "string" || !first.trim()) {
    return undefined;
  }

  const date = new Date(first);

  return Number.isNaN(date.getTime()) ? undefined : date;
}

const dateRangeShape = {
  from: z.preprocess(toOptionalDate, z.date().optional()).catch(undefined),
  to: z.preprocess(toOptionalDate, z.date().optional()).catch(undefined),
} as const;

/** Free-text match (model / task type) used by the AI request filters. */
const aiTextFilterSchema = z
  .preprocess(
    (value) => emptyToUndefined(firstString(value)),
    z.string().trim().max(120, "Filter must be 120 characters or fewer.").optional(),
  )
  .catch(undefined);

const aiProviderFilterSchema = z
  .preprocess(
    (value) => emptyToUndefined(firstString(value)),
    z.enum(ADMIN_AI_PROVIDERS).optional(),
  )
  .catch(undefined);

const aiCallStatusFilterSchema = z
  .preprocess(
    (value) => emptyToUndefined(firstString(value)),
    z.enum(["success", "error"]).optional(),
  )
  .catch(undefined);

export const adminAiRequestsFiltersSchema = z.preprocess(
  normalizeSearchAlias,
  z.object({
    provider: aiProviderFilterSchema,
    model: aiTextFilterSchema,
    taskType: aiTextFilterSchema,
    status: aiCallStatusFilterSchema,
    businessId: z
      .preprocess(
        (value) => emptyToUndefined(firstString(value)),
        adminIdSchema.optional(),
      )
      .catch(undefined),
    ...searchQueryShape,
    ...dateRangeShape,
    ...paginationShape,
  }),
);

export const adminAiErrorsFiltersSchema = z.object({
  provider: aiProviderFilterSchema,
  model: aiTextFilterSchema,
  taskType: aiTextFilterSchema,
  ...paginationShape,
});

export const adminEmailsListFiltersSchema = z.preprocess(
  normalizeSearchAlias,
  z.object({
    status: z
      .preprocess(
        (value) => emptyToUndefined(firstString(value)),
        z.enum(emailOutboxStatuses).optional(),
      )
      .catch(undefined),
    emailType: z
      .preprocess(
        (value) => emptyToUndefined(firstString(value)),
        z.enum(emailTypes).optional(),
      )
      .catch(undefined),
    provider: z
      .preprocess(
        (value) => emptyToUndefined(firstString(value)),
        z.enum(emailProviders).optional(),
      )
      .catch(undefined),
    ...searchQueryShape,
    ...paginationShape,
  }),
);

export const adminUsageFiltersSchema = z.object({
  days: z
    .preprocess((value) => {
      const first = firstString(value);

      if (first === "7" || first === "14" || first === "30") {
        return Number(first);
      }

      return undefined;
    }, z.number().optional())
    .catch(undefined),
  resource: z
    .preprocess(
      (value) => emptyToUndefined(firstString(value)),
      z.enum(ADMIN_USAGE_BUSINESS_RESOURCES).optional(),
    )
    .catch(undefined),
});

export const adminAuditLogListFiltersSchema = z.object({  adminUserId: z
    .preprocess(
      (value) => emptyToUndefined(firstString(value)),
      adminIdSchema.optional(),
    )
    .catch(undefined),
  action: z
    .preprocess(
      (value) => emptyToUndefined(firstString(value)),
      adminActionSchema.optional(),
    )
    .catch(undefined),
  targetType: z
    .preprocess(
      (value) => emptyToUndefined(firstString(value)),
      adminTargetTypeSchema.optional(),
    )
    .catch(undefined),
  targetId: z
    .preprocess(
      (value) => emptyToUndefined(firstString(value)),
      adminIdSchema.optional(),
    )
    .catch(undefined),
  page: paginationShape.page,
  pageSize: z
    .preprocess(
      (value) => {
        const normalized = firstString(value);

        if (normalized == null || normalized === "") {
          return ADMIN_AUDIT_PAGE_SIZE;
        }

        if (typeof normalized === "number") {
          return normalized;
        }

        if (typeof normalized !== "string") {
          return ADMIN_AUDIT_PAGE_SIZE;
        }

        const trimmed = normalized.trim();
        return trimmed ? Number(trimmed) : ADMIN_AUDIT_PAGE_SIZE;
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
    .catch(ADMIN_AUDIT_PAGE_SIZE),
});

export type AdminUsersListFilters = z.infer<typeof adminUsersListFiltersSchema>;
export type AdminBusinessesListFilters = z.infer<
  typeof adminBusinessesListFiltersSchema
>;
export type AdminInquiriesListFilters = z.infer<
  typeof adminInquiriesListFiltersSchema
>;
export type AdminQuotesListFilters = z.infer<typeof adminQuotesListFiltersSchema>;
export type AdminInvoicesListFilters = z.infer<
  typeof adminInvoicesListFiltersSchema
>;
export type AdminAiRequestsListFilters = z.infer<
  typeof adminAiRequestsFiltersSchema
>;
export type AdminAiErrorsListFilters = z.infer<
  typeof adminAiErrorsFiltersSchema
>;
export type AdminEmailsListFilters = z.infer<
  typeof adminEmailsListFiltersSchema
>;
export type AdminAuditLogListFilters = z.infer<
  typeof adminAuditLogListFiltersSchema
>;
