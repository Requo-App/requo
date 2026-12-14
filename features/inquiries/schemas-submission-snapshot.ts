/** Submitted-field snapshot building for public inquiry submissions. */
/** Public inquiry submission schemas: attachment token, dynamic field builders, snapshot, and validation. */

import {
  getInquiryFormFieldInputName,
  getInquirySubmittedFieldValueDisplay,
  inquiryContactFieldKeys,
  inquiryContactMethods,
  normalizeInquiryContactHandleSubmissionValue,
  type InquiryFormConfig,
  type InquiryFormFieldDefinition,
  type InquiryContactMethod,
  type InquirySubmittedFieldSnapshot,
  type InquirySubmittedFieldSnapshotField,
} from "@/features/inquiries/form-config";

export function isInquiryContactMethod(value: unknown): value is InquiryContactMethod {
  return (
    typeof value === "string" &&
    inquiryContactMethods.includes(value as InquiryContactMethod)
  );
}

export function normalizeCustomerContactHandle(
  method: unknown,
  handle: unknown,
) {
  if (!isInquiryContactMethod(method) || typeof handle !== "string") {
    return handle;
  }

  return normalizeInquiryContactHandleSubmissionValue(method, handle);
}

function getSubmittedFieldSnapshotValue(
  field: InquiryFormFieldDefinition | (typeof inquiryContactFieldKeys)[number],
  parsedValues: Record<string, unknown>,
): InquirySubmittedFieldSnapshotField["value"] {
  const inputName =
    typeof field === "string" ? field : getInquiryFormFieldInputName(field);
  const value = parsedValues[inputName];

  if (typeof value === "string") {
    const trimmedValue = value.trim();

    return trimmedValue ? trimmedValue : null;
  }

  if (Array.isArray(value)) {
    return value.length ? value : null;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (value instanceof File) {
    return value.name.trim() ? value.name : null;
  }

  return null;
}

export function buildSubmittedFieldSnapshot(
  config: InquiryFormConfig,
  parsedValues: Record<string, unknown>,
) {
  const fields: InquirySubmittedFieldSnapshotField[] = [];

  for (const contactKey of inquiryContactFieldKeys) {
    const field = config.contactFields[contactKey];

    if (!field || !field.enabled) {
      continue;
    }

    const value = getSubmittedFieldSnapshotValue(contactKey, parsedValues);

    fields.push({
      id: contactKey,
      label: field.label,
      value,
      displayValue: getInquirySubmittedFieldValueDisplay(value),
      fieldKind: "contact",
    });
  }

  for (const field of config.projectFields) {
    if (field.kind === "system" && !field.enabled) {
      continue;
    }

    // The attachment field holds a signed upload token, which is a
    // capability rather than a submitted value. The attachment itself is
    // shown from the attachment rows.
    if (field.kind === "system" && field.key === "attachment") {
      continue;
    }

    const value = getSubmittedFieldSnapshotValue(field, parsedValues);

    fields.push({
      id: field.kind === "system" ? field.key : field.id,
      label: field.label,
      value,
      displayValue: getInquirySubmittedFieldValueDisplay(value),
      fieldKind: field.kind === "system" ? "system" : "custom",
    });
  }

  return {
    version: 1,
    businessType: config.businessType,
    fields,
  } satisfies InquirySubmittedFieldSnapshot;
}

