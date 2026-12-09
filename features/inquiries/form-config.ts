export {
  getRecipeCriticalFieldId,
  getRecipeCriticalFieldIdForLabel,
  requireCriticalInquiryFields,
} from "./form-config-recipe";
export {
  inquiryContactFieldKeys,
  inquiryCustomFieldTypeMeta,
  systemFieldDefaultLabels,
} from "./form-config-types";
export type {
  InquiryContactFieldKey,
  InquiryCustomFieldType,
  InquiryFieldOption,
  InquiryContactFieldConfig,
  InquiryFormSystemFieldDefinition,
  InquiryFormCustomFieldDefinition,
  InquiryFormFieldDefinition,
  InquiryFormConfig,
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
