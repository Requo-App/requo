/** Manual quick-inquiry schemas and form-config factory. */

import {
  type InquiryFormConfig,
} from "@/features/inquiries/form-config";

import {
  validatePublicInquirySubmission,
} from "./schemas-submission";
const manualQuickInquiryFieldKeys = new Set([
  "requestedDeadline",
  "budgetText",
  "details",
  // The quick-add editor renders an attachment section and submits a file
  // with the form. Stripping the field here made that section unreachable
  // and silently dropped the uploaded file.
  "attachment",
]);

export function createManualQuickInquiryFormConfig(
  config: InquiryFormConfig,
): InquiryFormConfig {
  const projectFields = config.projectFields
    .filter(
      (field) =>
        (field.kind === "system" && manualQuickInquiryFieldKeys.has(field.key)) ||
        (field.kind === "custom" && field.required),
    )
    .map((field) => ({
      ...field,
      ...(field.kind === "system" ? { enabled: true } : {}),
      required: field.kind === "custom" ? true : field.key === "details" || field.required,
    }));

  return {
    ...config,
    contactFields: {
      ...config.contactFields,
      customerName: {
        ...config.contactFields.customerName,
        enabled: true,
        required: true,
      },
      email: {
        ...(config.contactFields.email ?? { label: "Email", placeholder: "you@example.com" }),
        enabled: true,
        required: true,
      },
      preferredContact: {
        ...config.contactFields.preferredContact,
        enabled: true,
        required: true,
      },
    },
    projectFields,
  };
}

export function validateManualQuickInquirySubmission(
  config: InquiryFormConfig,
  formData: FormData,
) {
  return validatePublicInquirySubmission(
    createManualQuickInquiryFormConfig(config),
    formData,
  );
}
