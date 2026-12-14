/** Recurring-service (cleaning) default field factory. */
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
export function createRecurringServiceFields() {
  const businessType: StarterTemplateBusinessType = "cleaning_services";

  return [
    createSystemField("details", {
      label: "What service do you need?",
      placeholder: getProjectPlaceholder("details", businessType),
      required: true,
    }),
    createCustomField("service-address", "short_text", {
      label: "Service location",
      placeholder: getProjectPlaceholder("location", businessType),
      required: true,
    }),
    createCustomField("property-size", "select", {
      label: "Property size",
      options: [
        createOption("small", "Small (studio / 1 bed)"),
        createOption("medium", "Medium (2–3 bed)"),
        createOption("large", "Large (4+ bed)"),
        createOption("commercial", "Commercial space"),
      ],
    }),
    createCustomField("frequency", "select", {
      label: "Frequency",
      options: [
        createOption("one-time", "One-time"),
        createOption("weekly", "Weekly"),
        createOption("biweekly", "Every 2 weeks"),
        createOption("monthly", "Monthly"),
        createOption("custom", "Custom schedule"),
      ],
    }),
    createCustomField("preferred-start", "date", {
      label: "Preferred start date",
    }),
    createCustomField("access-notes", "short_text", {
      label: "Access notes",
      placeholder: "Gate code, parking, unit number",
    }),
    createSystemField("attachment", {
      label: "Photos",
      enabled: true,
    }),
  ] satisfies InquiryFormFieldDefinition[];
}
