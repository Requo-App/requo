/** Event/rentals default field factory. */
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
export function createEventServicesFields() {
  const businessType: StarterTemplateBusinessType = "event_services_rentals";

  return [
    createSystemField("details", {
      label: "Tell us about your event",
      placeholder: getProjectPlaceholder("details", businessType),
      required: true,
    }),
    createCustomField("event-date", "date", {
      label: "Event or shoot date",
      required: true,
    }),
    createCustomField("venue-location", "short_text", {
      label: "Venue or location",
      placeholder: getProjectPlaceholder("location", businessType),
      required: true,
    }),
    createCustomField("duration", "select", {
      label: "Duration",
      options: [
        createOption("1-2h", "1–2 hours"),
        createOption("3-4h", "3–4 hours"),
        createOption("half-day", "Half day"),
        createOption("full-day", "Full day"),
        createOption("multi-day", "Multiple days"),
      ],
    }),
    createCustomField("guest-count", "number", {
      label: "Guest or attendee count",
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
