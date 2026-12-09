/**
 * Pure helpers and shared constants for the service form: field-id/type derivations, option drafts, timer scheduling, DnD ids.
 *
 * Extracted from `service-form.tsx`, which remains the entry component.
 */
import {
  type MutableRefObject,
} from "react";

import {
  inquiryCustomFieldTypeMeta,
  inquiryContactMethodLabels,
  inquiryContactMethods,
  type InquiryFormCustomFieldDefinition,
  type InquiryFieldOption,
  type InquiryFormFieldDefinition,
  type InquiryFormSystemFieldDefinition,
} from "@/features/inquiries/form-config";
import type {
  ServicePreviewDraft,
} from "@/features/settings/types";
import { prefixedId } from "@/lib/ids";

export const MAX_CUSTOM_FIELD_OPTIONS = 12;

export const inquiryProjectFieldsDndContextId = "service-project-fields-dnd";

export const inquiryProjectFieldsSortableContextId =
  "service-project-fields-sortable";

export const inquirySortableTransition = {
  duration: 150,
  easing: "cubic-bezier(0.32, 0.72, 0, 1)",
} as const;

export const contactMethodOptions = inquiryContactMethods.map((method) => ({
  label: inquiryContactMethodLabels[method],
  value: method,
}));

export function isWideField(field: InquiryFormFieldDefinition) {
  return (
    (field.kind === "system" && field.key === "details") ||
    (field.kind === "custom" &&
      (field.fieldType === "long_text" || field.fieldType === "multi_select"))
  );
}

export function getFieldId(field: InquiryFormFieldDefinition) {
  return field.kind === "system" ? field.key : field.id;
}

export function clearProjectFieldTimers(timeoutRef: MutableRefObject<number[]>) {
  for (const timeoutId of timeoutRef.current) {
    window.clearTimeout(timeoutId);
  }

  timeoutRef.current = [];
}

export function scheduleProjectFieldTimeout(
  timeoutRef: MutableRefObject<number[]>,
  callback: () => void,
  delay: number,
) {
  const timeoutId = window.setTimeout(() => {
    timeoutRef.current = timeoutRef.current.filter((currentId) => currentId !== timeoutId);
    callback();
  }, delay);

  timeoutRef.current = [...timeoutRef.current, timeoutId];
}

export function getFieldTypeLabel(field: InquiryFormFieldDefinition) {
  return field.kind === "system"
    ? getSystemFieldInputKindLabel(field)
    : inquiryCustomFieldTypeMeta[field.fieldType].label;
}

export function getSystemFieldTitle(field: InquiryFormSystemFieldDefinition) {
  switch (field.key) {
    case "requestedDeadline":
      return "Requested deadline";
    case "budgetText":
      return "Budget";
    case "details":
      return "Details";
    case "attachment":
      return "Attachment";
  }
}

function getSystemFieldInputKindLabel(field: InquiryFormSystemFieldDefinition) {
  switch (field.key) {
    case "requestedDeadline":
      return "Date";
    case "details":
      return "Long text";
    case "attachment":
      return "File upload";
    default:
      return "Text";
  }
}

export function normalizeOptionValue(label: string) {
  return label.trim().toLowerCase().replace(/\s+/g, "-");
}

export function createCustomFieldDraft(
  overrides: Partial<
    Pick<InquiryFormCustomFieldDefinition, "label" | "placeholder" | "fieldType">
  > = {},
): InquiryFormCustomFieldDefinition {
  const fieldType = overrides.fieldType ?? "short_text";

  return {
    kind: "custom",
    id: prefixedId("custom"),
    fieldType,
    label: overrides.label ?? "",
    placeholder: overrides.placeholder ?? "",
    required: false,
    options:
      fieldType === "select" || fieldType === "multi_select"
        ? [createFieldOptionDraft()]
        : undefined,
  };
}

export function createFieldOptionDraft(): InquiryFieldOption {
  const id = prefixedId("option");

  return {
    id,
    label: "",
    value: "",
  };
}

export function draftMatchesState({
  draft,
  previewDraft,
}: {
  draft: ServicePreviewDraft;
  previewDraft: ServicePreviewDraft;
}) {
  return JSON.stringify(draft) === JSON.stringify(previewDraft);
}
