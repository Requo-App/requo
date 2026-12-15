/** Route-param, upload-request, list-filter, and dashboard action schemas. */
import { z } from "zod";

import {
  coercePositiveInteger,
  emptyToUndefined,
  firstString,
} from "@/lib/zod-helpers";
import {
  inquiryRecordViews,
  inquirySourceFilterValues,
  inquiryStatusFilterValues,
  inquiryWorkflowStatuses,
} from "@/features/inquiries/types";

export const inquiryIdSchema = z.string().trim().min(1).max(128);

export const inquiryRouteParamsSchema = z.object({
  id: inquiryIdSchema,
});

export const inquiryAttachmentRouteParamsSchema = z.object({
  id: inquiryIdSchema,
  attachmentId: z.string().trim().min(1).max(128),
});

const publicInquiryUploadSlugSchema = z.string().trim().min(1).max(120);

/**
 * Request body for the public attachment upload route.
 *
 * `formSlug` is the pre-Service name for the same value. Keep accepting it
 * while clients loaded before the rename can still submit an upload.
 */
export const publicInquiryUploadRequestSchema = z
  .object({
    businessSlug: publicInquiryUploadSlugSchema,
    serviceSlug: publicInquiryUploadSlugSchema.optional(),
    formSlug: publicInquiryUploadSlugSchema.optional(),
    fileName: z.string().trim().min(1).max(255),
    contentType: z.string().trim().max(255).optional(),
    size: z.number().int().positive().max(100 * 1024 * 1024),
  })
  .transform(({ formSlug, ...value }) => ({
    ...value,
    serviceSlug: value.serviceSlug ?? formSlug,
  }));

export const inquiryListFiltersSchema = z.object({
  q: z
    .preprocess(
      (value) => emptyToUndefined(firstString(value)),
      z.string().trim().max(120).optional(),
    )
    .catch(undefined),
  view: z
    .preprocess(
      (value) => firstString(value) ?? "active",
      z.enum(inquiryRecordViews),
    )
    .catch("active"),
  status: z
    .preprocess(
      (value) => firstString(value) ?? "all",
      z.enum(inquiryStatusFilterValues),
    )
    .catch("all"),
  form: z
    .preprocess(
      (value) => firstString(value) ?? "all",
      z.string().trim().max(120),
    )
    .catch("all"),
  source: z
    .preprocess(
      (value) => firstString(value) ?? "all",
      z.enum(inquirySourceFilterValues),
    )
    .catch("all"),
  sort: z
    .preprocess(
      (value) => firstString(value) ?? "newest",
      z.enum(["newest", "oldest"]),
    )
    .catch("newest"),
  escalated: z
    .preprocess((value) => {
      const first = firstString(value);
      return first === "1" || first === "true";
    }, z.boolean())
    .catch(false),
  unread: z
    .preprocess((value) => {
      const first = firstString(value);
      return first === "1" || first === "true";
    }, z.boolean())
    .catch(false),
  page: coercePositiveInteger("Page").catch(1),
});

export const inquiryFormSelectionSchema = z.object({
  serviceSlug: z
    .string()
    .trim()
    .min(1, "Choose an inquiry form.")
    .max(120),
});

export const inquiryNoteSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Enter an internal note.")
    .max(2000, "Notes must be 2,000 characters or fewer."),
});

export const inquiryStatusChangeSchema = z.object({
  status: z.enum(inquiryWorkflowStatuses),
});

