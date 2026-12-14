/**
 * Inquiry form-config catalogues and types: field kinds, contact/custom
 * field keys, system-field defaults, and the config/snapshot shapes.
 */

import {
  type BusinessType,
} from "@/features/inquiries/business-types";

export const inquiryCustomFieldTypes = [
  "short_text",
  "long_text",
  "select",
  "multi_select",
  "number",
  "date",
  "boolean",
] as const;

export type InquiryCustomFieldType = (typeof inquiryCustomFieldTypes)[number];

export const inquiryFieldKinds = ["contact", "system", "custom"] as const;
export type InquiryFieldKind = (typeof inquiryFieldKinds)[number];

export const inquiryContactFieldKeys = [
  "customerName",
  "email",
  "preferredContact",
] as const;

export type InquiryContactFieldKey = (typeof inquiryContactFieldKeys)[number];

/**
 * Fixed labels for contact fields in inquiry detail display.
 * These labels are used on the dashboard/detail side and cannot be renamed.
 * The form-facing labels (e.g. "Your name") remain editable for public form UX.
 */

/**
 * Default labels for system (default inquiry) fields.
 * Used as fallback when no snapshot label is available.
 */
export const systemFieldDefaultLabels: Record<InquiryProjectSystemFieldKey, string> = {
  requestedDeadline: "Deadline",
  budgetText: "Budget",
  details: "Message",
  attachment: "Attachment",
};

export const inquiryProjectSystemFieldKeys = [
  "requestedDeadline",
  "budgetText",
  "details",
  "attachment",
] as const;

export type InquiryProjectSystemFieldKey =
  (typeof inquiryProjectSystemFieldKeys)[number];

export const inquiryCustomFieldTypeMeta: Record<
  InquiryCustomFieldType,
  { label: string }
> = {
  short_text: { label: "Short text" },
  long_text: { label: "Long text" },
  select: { label: "Select" },
  multi_select: { label: "Multi-select" },
  number: { label: "Number" },
  date: { label: "Date" },
  boolean: { label: "Yes / No" },
};

export type InquiryFieldOption = {
  id: string;
  label: string;
  value: string;
};

export type InquiryContactFieldConfig = {
  label: string;
  placeholder?: string;
  enabled: boolean;
  required: boolean;
};

export type InquiryFormSystemFieldDefinition = {
  kind: "system";
  key: InquiryProjectSystemFieldKey;
  label: string;
  placeholder?: string;
  enabled: boolean;
  required: boolean;
};

export type InquiryFormCustomFieldDefinition = {
  kind: "custom";
  id: string;
  fieldType: InquiryCustomFieldType;
  label: string;
  placeholder?: string;
  required: boolean;
  options?: InquiryFieldOption[];
};

export type InquiryFormFieldDefinition =
  | InquiryFormSystemFieldDefinition
  | InquiryFormCustomFieldDefinition;

export type InquiryFormGroupLabels = {
  contact: string;
  project: string;
};

export type InquiryFormContactFields = {
  customerName: InquiryContactFieldConfig;
  email?: InquiryContactFieldConfig;
  preferredContact: InquiryContactFieldConfig;
};

export type InquiryFormConfig = {
  version: 1;
  businessType: BusinessType;
  groupLabels: InquiryFormGroupLabels;
  contactFields: InquiryFormContactFields;
  projectFields: InquiryFormFieldDefinition[];
};

export type InquirySubmittedFieldSnapshotField = {
  id: string;
  label: string;
  value: string | string[] | boolean | null;
  displayValue: string;
  /** Added for field grouping in inquiry detail display. Optional for backward compat with old snapshots. */
  fieldKind?: InquiryFieldKind;
};

export type InquirySubmittedFieldSnapshot = {
  version: 1;
  businessType: BusinessType;
  fields: InquirySubmittedFieldSnapshotField[];
};

