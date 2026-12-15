/** Contractor/home-improvement default field factory. */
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
export function createContractorHomeImprovementFields() {
  const businessType: StarterTemplateBusinessType = "contractor_home_improvement";

  return [
    createSystemField("details", {
      label: "Describe the project or work needed",
      placeholder: getProjectPlaceholder("details", businessType),
      required: true,
    }),
    createCustomField("service-address", "short_text", {
      label: "Service location",
      placeholder: getProjectPlaceholder("location", businessType),
    }),
    createCustomField("property-type", "select", {
      label: "Location type",
      options: [
        createOption("house", "House"),
        createOption("condo", "Condo"),
        createOption("apartment", "Apartment"),
        createOption("commercial", "Commercial"),
      ],
    }),
    createCustomField("preferred-visit", "date", {
      label: "Preferred visit or start date",
    }),
    createCustomField("access-notes", "short_text", {
      label: "Access notes",
      placeholder: "Gate code, parking, unit number",
    }),
    createSystemField("requestedDeadline", {
      label: "Target completion",
      placeholder: getProjectPlaceholder("requestedDeadline", businessType),
      enabled: true,
    }),
    createSystemField("budgetText", {
      label: "Budget range",
      placeholder: getProjectPlaceholder("budgetText", businessType),
      enabled: true,
    }),
    createSystemField("attachment", {
      label: "Photos or plans",
      enabled: true,
    }),
  ] satisfies InquiryFormFieldDefinition[];
}
