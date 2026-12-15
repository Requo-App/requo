/** General project-services default field factory. */
/**
 * Default inquiry form configs: per-business-type field factories,
 * placeholders, and contact-field defaults.
 */

import {
  type StarterTemplateBusinessType,
} from "@/features/businesses/starter-templates";
import type {
  InquiryFormFieldDefinition,
} from "./form-config-types";
import {
  createCustomField,
  createSystemField,
  getProjectPlaceholder,
} from "./form-config-defaults-shared";
export function createGeneralProjectServicesFields(
  businessType: StarterTemplateBusinessType = "general_project_services",
) {
  return [
    createSystemField("details", {
      label: "What do you need help with?",
      placeholder: getProjectPlaceholder("details", businessType),
      required: true,
    }),
    createCustomField("site-location", "short_text", {
      label: "Service location",
      placeholder: getProjectPlaceholder("location", businessType),
    }),
    createSystemField("requestedDeadline", {
      label: "Preferred timing",
      placeholder: getProjectPlaceholder("requestedDeadline", businessType),
      enabled: true,
    }),
    createSystemField("budgetText", {
      label: "Budget range",
      placeholder: getProjectPlaceholder("budgetText", businessType),
      enabled: true,
    }),
    createSystemField("attachment", {
      label: "Reference files",
      enabled: true,
    }),
  ] satisfies InquiryFormFieldDefinition[];
}
