/**
 * Zod schemas for stored inquiry form configs and submitted-field
 * snapshots, plus the unknown-value normalizers built on them.
 */
import { z } from "zod";

import {
  businessTypes,
  normalizeBusinessType,
  type BusinessType,
} from "@/features/inquiries/business-types";
import { optionalText } from "@/lib/zod-helpers";
import type {
  InquiryContactFieldKey,
  InquiryFormFieldDefinition,
} from "./form-config-types";
import {
  inquiryCustomFieldTypes,
  inquiryFieldKinds,
  inquiryProjectSystemFieldKeys,
} from "./form-config-types";

export function normalizeInquiryFormConfigValue(
  value: unknown,
  fallbackBusinessType: BusinessType,
) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }

  return {
    ...value,
    businessType: normalizeBusinessType(
      (value as { businessType?: unknown }).businessType,
      fallbackBusinessType,
    ),
  };
}

export function normalizeInquirySubmittedFieldSnapshotValue(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }

  return {
    ...value,
    businessType: normalizeBusinessType(
      (value as { businessType?: unknown }).businessType,
    ),
  };
}

const inquiryFieldOptionSchema = z.object({
  id: z.string().trim().min(1).max(120),
  label: z.string().trim().min(1).max(80),
  value: z.string().trim().min(1).max(80),
});

const inquiryContactFieldConfigSchema = z.object({
  label: z.string().trim().min(1).max(80),
  placeholder: optionalText(160),
  enabled: z.boolean(),
  required: z.boolean(),
});

const inquiryFormGroupLabelsSchema = z
  .object({
    contact: z.string().trim().min(1).max(40),
    project: z.string().trim().min(1).max(40),
  })
  .partial();

export const inquiryFormSystemFieldSchema = z.object({
  kind: z.literal("system"),
  key: z.enum(inquiryProjectSystemFieldKeys),
  label: z.string().trim().min(1).max(80),
  placeholder: optionalText(160),
  enabled: z.boolean(),
  required: z.boolean(),
});

const inquiryFormCustomFieldBaseSchema = z.object({
  kind: z.literal("custom"),
  id: z.string().trim().min(1).max(120),
  fieldType: z.enum(inquiryCustomFieldTypes),
  label: z.string().trim().min(1).max(80),
  placeholder: optionalText(160),
  required: z.boolean(),
});

const inquiryFormCustomFieldOptionsSchema =
  inquiryFormCustomFieldBaseSchema.extend({
    fieldType: z.enum(["select", "multi_select"]),
    options: z.array(inquiryFieldOptionSchema).min(1).max(12),
  });

const inquiryFormCustomFieldSimpleSchema =
  inquiryFormCustomFieldBaseSchema.extend({
    fieldType: z.enum(["short_text", "long_text", "number", "date", "boolean"]),
    options: z.undefined().optional(),
  });

export const inquiryFormCustomFieldSchema = z.union([
  inquiryFormCustomFieldOptionsSchema,
  inquiryFormCustomFieldSimpleSchema,
]);

export const inquiryFormFieldSchema = z.union([
  inquiryFormSystemFieldSchema,
  inquiryFormCustomFieldSchema,
]);

export const inquirySubmittedFieldSnapshotFieldSchema = z.object({
  id: z.string().trim().min(1).max(120),
  label: z.string().trim().min(1).max(120),
  value: z.union([z.string(), z.array(z.string()), z.boolean(), z.null()]),
  displayValue: z.string().trim().min(1).max(2000),
  fieldKind: z.enum(inquiryFieldKinds).optional(),
});

export const inquirySubmittedFieldSnapshotSchema = z.object({
  version: z.literal(1),
  businessType: z.enum(businessTypes),
  fields: z.array(inquirySubmittedFieldSnapshotFieldSchema).max(40),
});

export const inquiryFormConfigSchema = z
  .object({
    version: z.literal(1),
    businessType: z.enum(businessTypes),
    groupLabels: inquiryFormGroupLabelsSchema.optional(),
    contactFields: z.object({
      customerName: inquiryContactFieldConfigSchema,
      email: inquiryContactFieldConfigSchema.optional(),
      preferredContact: inquiryContactFieldConfigSchema,
    }),
    projectFields: z.array(inquiryFormFieldSchema).max(24),
  })
  .superRefine((value, context) => {
    const detailsFields = value.projectFields.filter(
      (field) => field.kind === "system" && field.key === "details",
    );

    if (detailsFields.length !== 1) {
      context.addIssue({
        code: "custom",
        message: "Include exactly one details field.",
        path: ["projectFields"],
      });
    }

    // Legacy configs may still carry a serviceCategory field from before the
    // Service-owned form refactor. It is no longer a customer-facing question
    // and must not be present going forward.
    const legacyServiceFields = value.projectFields.filter(
      (field) =>
        (field.kind === "system" &&
          (field as { key?: string }).key === "serviceCategory") ||
        (field.kind === "custom" &&
          ((field as { id?: string }).id === "serviceCategory" ||
            getInquiryFormFieldInputName(field as never) ===
              "serviceCategory")),
    );

    if (legacyServiceFields.length > 0) {
      context.addIssue({
        code: "custom",
        message:
          "Service selection is owned by the Service form and must not be a customer-facing field.",
        path: ["projectFields"],
      });
    }

    for (const contactKey of ["customerName", "preferredContact"] as const) {
      const field = value.contactFields[contactKey as keyof typeof value.contactFields];

      if (!field?.enabled || !field?.required) {
        context.addIssue({
          code: "custom",
          message: "Name and preferred contact must stay enabled and required.",
          path: ["contactFields", contactKey],
        });
      }
    }

    if (value.contactFields.email && (!value.contactFields.email.enabled || !value.contactFields.email.required)) {
      context.addIssue({
        code: "custom",
        message: "Email must stay enabled and required.",
        path: ["contactFields", "email"],
      });
    }

    const ids = new Set<string>();

    for (const field of value.projectFields) {
      const id = field.kind === "system" ? field.key : field.id;

      if (ids.has(id)) {
        context.addIssue({
          code: "custom",
          message: "Each inquiry field must be unique.",
          path: ["projectFields"],
        });
      }

      ids.add(id);

      if (field.kind === "system") {
        if (field.key === "details" && (!field.enabled || !field.required)) {
          context.addIssue({
            code: "custom",
            message: "Details must stay enabled and required.",
            path: ["projectFields"],
          });
        }

        if (field.key === "attachment" && field.required) {
          context.addIssue({
            code: "custom",
            message: "Attachment cannot be required.",
            path: ["projectFields"],
          });
        }
      }
    }
  });

export function getInquiryFormFieldInputName(
  field: InquiryFormFieldDefinition | InquiryContactFieldKey,
) {
  if (typeof field === "string") {
    return field;
  }

  if (field.kind === "system") {
    return field.key;
  }

  return `custom_${field.id}`;
}

