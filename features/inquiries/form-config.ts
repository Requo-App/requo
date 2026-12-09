export {
  getRecipeCriticalFieldId,
  getRecipeCriticalFieldIdForLabel,
  requireCriticalInquiryFields,
} from "./form-config-recipe";
export {
  inquiryContactFieldKeys,
  inquiryCustomFieldTypes,
  inquiryFieldKinds,
  inquiryProjectSystemFieldKeys,
  inquiryCustomFieldTypeMeta,
  systemFieldDefaultLabels,
} from "./form-config-types";
export type {
  InquiryContactFieldKey,
  InquiryCustomFieldType,
  InquiryFieldKind,
  InquiryFieldOption,
  InquiryContactFieldConfig,
  InquiryFormSystemFieldDefinition,
  InquiryFormCustomFieldDefinition,
  InquiryFormFieldDefinition,
  InquiryFormGroupLabels,
  InquiryFormContactFields,
  InquiryFormConfig,
  InquiryProjectSystemFieldKey,
  InquirySubmittedFieldSnapshot,
  InquirySubmittedFieldSnapshotField,
} from "./form-config-types";
export {
  inquiryContactMethods,
  inquiryContactMethodLabels,
  getInquiryContactHandleUrl,
  getInquiryContactHandleUrlPrefix,
  normalizeInquiryContactHandleEditableValue,
  normalizeInquiryContactHandleSubmissionValue,
} from "./form-config-contact";
export type { InquiryContactMethod } from "./form-config-contact";
export {
  getInquiryFormFieldInputName,
  inquiryFormConfigSchema,
  inquiryFormCustomFieldSchema,
  inquiryFormFieldSchema,
  inquiryFormSystemFieldSchema,
  inquirySubmittedFieldSnapshotFieldSchema,
  inquirySubmittedFieldSnapshotSchema,
} from "./form-config-schemas";
export { createInquiryFormConfigDefaults } from "./form-config-defaults";
export {
  getAdditionalInquirySubmittedFields,
  getCustomSubmittedFields,
  getInquirySubmittedFieldValueDisplay,
  getNormalizedInquiryFormConfig,
  getNormalizedInquirySubmittedFieldSnapshot,
} from "./form-config-normalize";
