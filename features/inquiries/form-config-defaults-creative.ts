/** Creative-marketing default field factory. */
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
  createOption,
  createSystemField,
  getProjectPlaceholder,
} from "./form-config-defaults-shared";
export function createCreativeMarketingServicesFields() {
  const businessType: StarterTemplateBusinessType = "creative_marketing_services";

  return [
    createSystemField("details", {
      label: "Tell us about the project",
      placeholder: getProjectPlaceholder("details", businessType),
      required: true,
    }),
    createCustomField("project-timing", "date", {
      label: "Target date",
    }),
    createCustomField("delivery-focus", "multi_select", {
      label: "Where this will be used",
      options: [
        createOption("web", "Web"),
        createOption("social", "Social"),
        createOption("print", "Print"),
        createOption("email", "Email"),
        createOption("video", "Video"),
      ],
    }),
    createSystemField("budgetText", {
      label: "Budget",
      placeholder: getProjectPlaceholder("budgetText", businessType),
      enabled: true,
    }),
    createSystemField("attachment", {
      label: "Reference files",
      enabled: true,
    }),
  ] satisfies InquiryFormFieldDefinition[];
}
