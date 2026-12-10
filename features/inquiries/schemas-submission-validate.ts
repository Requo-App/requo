/** Public inquiry submission validation entry point. */
/** Public inquiry submission schemas: attachment token, dynamic field builders, snapshot, and validation. */

import {
  getInquiryFormFieldInputName,
  type InquiryFormConfig,
} from "@/features/inquiries/form-config";

import {
  createPublicInquirySubmissionSchema,
  getRawFormValue,
  getRawFormValues,
  type PublicInquirySubmissionInput,
} from "./schemas-submission-schema";
import {
  buildSubmittedFieldSnapshot,
  normalizeCustomerContactHandle,
} from "./schemas-submission-snapshot";

export function validatePublicInquirySubmission(
  config: InquiryFormConfig,
  formData: FormData,
) {
  const schema = createPublicInquirySubmissionSchema(config);
  const candidate: Record<string, unknown> = {};

  if (config.contactFields.customerName.enabled) {
    candidate.customerName = getRawFormValue(formData, "customerName");
  }

  if (config.contactFields.email?.enabled) {
    candidate.customerEmail = getRawFormValue(formData, "customerEmail");
  }
  
  if (config.contactFields.preferredContact.enabled) {
    candidate.customerContactMethod = getRawFormValue(formData, "customerContactMethod");
    candidate.customerContactHandle = normalizeCustomerContactHandle(
      candidate.customerContactMethod,
      getRawFormValue(formData, "customerContactHandle"),
    );
  }

  for (const field of config.projectFields) {
    if (field.kind === "system" && !field.enabled) {
      continue;
    }

    const inputName = getInquiryFormFieldInputName(field);
    candidate[inputName] =
      field.kind === "custom" && field.fieldType === "multi_select"
        ? getRawFormValues(formData, inputName)
        : getRawFormValue(formData, inputName);
  }

  const validationResult = schema.safeParse(candidate);

  if (!validationResult.success) {
    return validationResult;
  }

  const parsedValues = validationResult.data as Record<string, unknown>;
  const customerEmail = parsedValues.customerEmail ? String(parsedValues.customerEmail) : (parsedValues.customerContactMethod === "email" ? String(parsedValues.customerContactHandle || "") : null);
  const customerContactMethod = String(parsedValues.customerContactMethod ?? "email");
  // When method is email, use the dedicated email field value as the contact handle
  const customerContactHandle = customerContactMethod === "email"
    ? (customerEmail ?? "")
    : String(parsedValues.customerContactHandle ?? "");

  return {
    success: true as const,
    data: {
      customerName: String(parsedValues.customerName ?? ""),
      customerEmail,
      customerContactMethod,
      customerContactHandle,
      requestedDeadline:
        typeof parsedValues.requestedDeadline === "string"
          ? parsedValues.requestedDeadline
          : undefined,
      budgetText:
        typeof parsedValues.budgetText === "string"
          ? parsedValues.budgetText
          : undefined,
      details: String(parsedValues.details ?? ""),
      attachment:
        typeof parsedValues.attachment === "string"
          ? parsedValues.attachment
          : undefined,
      submittedFieldSnapshot: buildSubmittedFieldSnapshot(config, parsedValues),
    } satisfies PublicInquirySubmissionInput,
  };
}

