/** Public inquiry submission schema builders and assembly. */
/** Public inquiry submission schemas: attachment token, dynamic field builders, snapshot, and validation. */
import { z } from "zod";

import {
  getInquiryFormFieldInputName,
  inquiryContactMethods,
  type InquiryFormConfig,
  type InquiryFormCustomFieldDefinition,
  type InquirySubmittedFieldSnapshot,
} from "@/features/inquiries/form-config";
import {
  emptyToUndefined,
  isValidDateInput,
} from "@/lib/zod-helpers";

import {
  type PublicInquiryAttachmentUpload,
} from "@/features/inquiries/attachments";

const optionalAttachmentTokenSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().min(1).max(2000).optional(),
);

export type PublicInquirySubmissionInput = {
  customerName: string;
  customerEmail?: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  requestedDeadline?: string;
  budgetText?: string;
  details: string;
  /** Signed upload token for the attached file, when one was attached. */
  attachment?: string;
  /**
   * The uploaded file, resolved and validated by the action against the
   * business and the plan.
   */
  attachmentUpload?: PublicInquiryAttachmentUpload;
  /** Upload ceiling for this business's plan, enforced on the stored file. */
  maxAttachmentBytes?: number;
  submittedFieldSnapshot: InquirySubmittedFieldSnapshot;
};

function getTextFieldMessage(label: string) {
  return `Enter ${label.toLowerCase()}.`;
}

function getMinLengthFieldMessage(label: string, minLength: number) {
  return `${label} must be at least ${minLength} characters.`;
}

function getMaxLengthFieldMessage(label: string, maxLength: number) {
  return `${label} must be ${maxLength} characters or fewer.`;
}

function getChoiceFieldMessage(label: string) {
  return `Choose ${label.toLowerCase()}.`;
}

export function getRawFormValue(formData: FormData, name: string) {
  const value = formData.get(name);

  if (value instanceof File) {
    return value;
  }

  return typeof value === "string" ? value : undefined;
}

export function getRawFormValues(formData: FormData, name: string) {
  return formData
    .getAll(name)
    .filter((value): value is string => typeof value === "string");
}

export function createRequiredTextSchema({
  label,
  minLength = 1,
  maxLength,
}: {
  label: string;
  minLength?: number;
  maxLength: number;
}) {
  return z
    .string()
    .trim()
    .min(
      minLength,
      minLength > 1
        ? getMinLengthFieldMessage(label, minLength)
        : getTextFieldMessage(label),
    )
    .max(maxLength, getMaxLengthFieldMessage(label, maxLength));
}

export function createOptionalTextSchema(label: string, maxLength: number) {
  return z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .max(maxLength, getMaxLengthFieldMessage(label, maxLength))
      .optional(),
  );
}

export function createDateSchema(label: string, required: boolean) {
  const schema = z
    .string()
    .trim()
    .refine(isValidDateInput, `Enter a valid ${label.toLowerCase()}.`);

  if (required) {
    return z.preprocess(
      emptyToUndefined,
      schema.min(1, getTextFieldMessage(label)),
    );
  }

  return z.preprocess(emptyToUndefined, schema.optional());
}

export function createNumberSchema(label: string, required: boolean) {
  const schema = z
    .string()
    .trim()
    .refine(
      (value) => /^-?\d+(?:\.\d+)?$/.test(value),
      "Enter a valid number.",
    )
    .max(80, getMaxLengthFieldMessage(label, 80))
    .refine((value) => Number(value) >= 0, `${label} cannot be negative.`)
    .refine((value) => Number(value) <= 1_000_000_000, `${label} is too large.`);

  if (required) {
    return z.preprocess(
      emptyToUndefined,
      schema.min(1, getTextFieldMessage(label)),
    );
  }

  return z.preprocess(emptyToUndefined, schema.optional());
}

export function createSelectSchema(
  label: string,
  values: string[],
  required: boolean,
) {
  const optionSchema = z.enum(values as [string, ...string[]], {
    error: () => getChoiceFieldMessage(label),
  });

  if (required) {
    return z.preprocess(emptyToUndefined, optionSchema);
  }

  return z.preprocess(emptyToUndefined, optionSchema.optional());
}

export function createMultiSelectSchema(
  label: string,
  values: string[],
  required: boolean,
) {
  const optionSchema = z.enum(values as [string, ...string[]], {
    error: () => getChoiceFieldMessage(label),
  });
  const arraySchema = z
    .array(optionSchema)
    .max(12, `Choose no more than 12 ${label.toLowerCase()} options.`);

  if (required) {
    return z.preprocess(
      (value) => {
        if (!Array.isArray(value)) {
          return [];
        }

        return value.filter(
          (entry): entry is string =>
            typeof entry === "string" && entry.trim().length > 0,
        );
      },
      arraySchema.min(1, `Select at least one ${label.toLowerCase()} option.`),
    );
  }

  return z.preprocess(
    (value) => {
      if (!Array.isArray(value)) {
        return undefined;
      }

      const cleanedValue = value.filter(
        (entry): entry is string =>
          typeof entry === "string" && entry.trim().length > 0,
      );

      return cleanedValue.length ? cleanedValue : undefined;
    },
    arraySchema.optional(),
  );
}

export function createBooleanSchema(label: string, required: boolean) {
  if (required) {
    return z.preprocess(
      (value) => {
        if (value === "true") {
          return true;
        }

        if (value === "false") {
          return false;
        }

        return emptyToUndefined(value);
      },
      z.boolean({
        error: () => getChoiceFieldMessage(label),
      }),
    );
  }

  return z.preprocess(
    (value) => {
      if (value === "true") {
        return true;
      }

      if (value === "false") {
        return false;
      }

      return emptyToUndefined(value);
    },
    z
      .boolean({
        error: () => getChoiceFieldMessage(label),
      })
      .optional(),
  );
}

export function createCustomFieldSchema(field: InquiryFormCustomFieldDefinition) {
  switch (field.fieldType) {
    case "short_text":
      return field.required
        ? createRequiredTextSchema({ label: field.label, maxLength: 160 })
        : createOptionalTextSchema(field.label, 160);
    case "long_text":
      return field.required
        ? createRequiredTextSchema({
            label: field.label,
            minLength: 1,
            maxLength: 4000,
          })
        : createOptionalTextSchema(field.label, 4000);
    case "number":
      return createNumberSchema(field.label, field.required);
    case "date":
      return createDateSchema(field.label, field.required);
    case "boolean":
      return createBooleanSchema(field.label, field.required);
    case "select":
      return createSelectSchema(
        field.label,
        (field.options ?? []).map((option) => option.value),
        field.required,
      );
    case "multi_select":
      return createMultiSelectSchema(
        field.label,
        (field.options ?? []).map((option) => option.value),
        field.required,
      );
  }
}

export function createPublicInquirySubmissionSchema(config: InquiryFormConfig) {
  const shape: Record<string, z.ZodTypeAny> = {};

  if (config.contactFields.customerName.enabled) {
    shape.customerName = createRequiredTextSchema({
      label: config.contactFields.customerName.label,
      minLength: 2,
      maxLength: 120,
    });
  }

  if (config.contactFields.email?.enabled) {
    shape.customerEmail = z
      .string()
      .trim()
      .min(1, "Enter your email address.")
      .email("Enter a valid email address.")
      .max(320, "Email must be 320 characters or fewer.");
  }

  if (config.contactFields.preferredContact.enabled) {
    // The client offers a fixed set of contact methods, but the action is
    // public — the value has to be re-checked against that set here.
    shape.customerContactMethod = z.enum(inquiryContactMethods, {
      error: () => "Choose a preferred contact method.",
    });
    shape.customerContactHandle = z
      .string()
      .trim()
      .max(320, "Contact details must be 320 characters or fewer.")
      .optional()
      .default("");
  }

  for (const field of config.projectFields) {
    if (field.kind === "system" && !field.enabled) {
      continue;
    }

    const inputName = getInquiryFormFieldInputName(field);

    if (field.kind === "custom") {
      shape[inputName] = createCustomFieldSchema(field);
      continue;
    }

    switch (field.key) {
      case "requestedDeadline":
        shape[inputName] = createDateSchema(field.label, field.required);
        break;
      case "budgetText":
        shape[inputName] = field.required
          ? createRequiredTextSchema({
              label: field.label,
              maxLength: 120,
            })
          : createOptionalTextSchema(field.label, 120);
        break;
      case "details":
        shape[inputName] = createRequiredTextSchema({
          label: field.label,
          minLength: 10,
          maxLength: 4000,
        });
        break;
      case "attachment":
        shape[inputName] = optionalAttachmentTokenSchema;
        break;
    }
  }

  return z.object(shape).superRefine((data, ctx) => {
    // When preferred contact method is email, the dedicated email field covers it.
    // When it's something else, require the contact handle.
    if (data.customerContactMethod && data.customerContactMethod !== "email") {
      const handle = typeof data.customerContactHandle === "string" ? data.customerContactHandle.trim() : "";
      if (handle.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Enter your contact details.",
          path: ["customerContactHandle"],
        });
      }
    }
  });
}

