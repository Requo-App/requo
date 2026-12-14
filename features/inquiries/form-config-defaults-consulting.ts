/** Consulting/professional default field factory. */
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
export function createConsultingProfessionalServicesFields() {
  const businessType: StarterTemplateBusinessType = "consulting_professional_services";

  return [
    createSystemField("details", {
      label: "What are you trying to solve?",
      placeholder: getProjectPlaceholder("details", businessType),
      required: true,
    }),
    createCustomField("format", "select", {
      label: "Preferred format",
      options: [
        createOption("online", "Online"),
        createOption("in-person", "In person"),
        createOption("either", "Either"),
      ],
    }),
    createCustomField("participant-count", "number", {
      label: "Participant count",
    }),
    createCustomField("desired-start", "date", {
      label: "Desired start date",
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
