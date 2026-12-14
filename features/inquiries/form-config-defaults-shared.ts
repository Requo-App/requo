/**
 * Shared inquiry-form default builders: group labels, system/custom field
 * factories, and placeholder catalogues.
 */
/**
 * Default inquiry form configs: per-business-type field factories,
 * placeholders, and contact-field defaults.
 */

import {
  getStarterTemplateBusinessType,
  type StarterTemplateBusinessType,
} from "@/features/businesses/starter-templates";
import {
  type StarterWorkflowKey,
} from "@/features/businesses/starter-workflows";
import {
  type BusinessType,
} from "@/features/inquiries/business-types";
import type {
  InquiryContactFieldConfig,
  InquiryContactFieldKey,
  InquiryCustomFieldType,
  InquiryFieldOption,
  InquiryFormCustomFieldDefinition,
  InquiryFormGroupLabels,
  InquiryFormSystemFieldDefinition,
  InquiryProjectSystemFieldKey,
} from "./form-config-types";

export type CreateInquiryFormConfigDefaultsInput = {
  businessType?: BusinessType;
  /**
   * Explicit workflow selection for generating inquiry form fields.
   * When provided, this determines the field pattern directly.
   * When absent, the workflow is derived from businessType for backward compatibility.
   */
  starterWorkflow?: StarterWorkflowKey;
};

export function getDefaultInquiryFormGroupLabels(
  businessType: BusinessType,
): InquiryFormGroupLabels {
  const contact = "Contact details";

  switch (getStarterTemplateBusinessType(businessType)) {
    case "creative_marketing_services":
      return { contact, project: "Project brief" };
    case "consulting_professional_services":
      return { contact, project: "Discovery details" };
    case "contractor_home_improvement":
      return { contact, project: "Project details" };
    case "event_services_rentals":
      return { contact, project: "Event details" };
    case "cleaning_services":
      return { contact, project: "Service details" };
    case "general_project_services":
    default:
      return { contact, project: "Inquiry details" };
  }
}

export function createOption(value: string, label?: string): InquiryFieldOption {
  return {
    id: value,
    label: label ?? value,
    value,
  };
}

export function createSystemField(
  key: InquiryProjectSystemFieldKey,
  {
    label,
    placeholder,
    enabled = true,
    required = false,
  }: {
    label: string;
    placeholder?: string;
    enabled?: boolean;
    required?: boolean;
  },
): InquiryFormSystemFieldDefinition {
  return {
    kind: "system",
    key,
    label,
    placeholder,
    enabled,
    required,
  };
}

export function createCustomField(
  id: string,
  fieldType: InquiryCustomFieldType,
  {
    label,
    placeholder,
    required = false,
    options,
  }: {
    label: string;
    placeholder?: string;
    required?: boolean;
    options?: InquiryFieldOption[];
  },
): InquiryFormCustomFieldDefinition {
  return {
    kind: "custom",
    id,
    fieldType,
    label,
    placeholder,
    required,
    options,
  };
}

// Centralized placeholder definitions by business type category
const placeholderDefinitions = {
  // Contact field placeholders by business type
  contact: {
    // For professional/consulting services - more formal
    consulting_professional_services: {
      customerName: "e.g. Taylor Smith",
      email: "taylor@company.com",
      preferredContact: "How should we reach you?",
    },
    // For contractors/home services - practical, on-site focused
    contractor_home_improvement: {
      customerName: "e.g. Alex Rivera",
      email: "alex@email.com",
      preferredContact: "Best way to reach you?",
    },
    // For creative services - friendly, project-focused
    creative_marketing_services: {
      customerName: "e.g. Jordan Lee",
      email: "jordan@brand.com",
      preferredContact: "How should we reach you?",
    },
    // For event/production services
    event_services_rentals: {
      customerName: "e.g. Sam Torres",
      email: "sam@events.com",
      preferredContact: "Best way to reach you?",
    },
    // For recurring/cleaning services
    cleaning_services: {
      customerName: "e.g. Lisa Chen",
      email: "lisa@email.com",
      preferredContact: "Best way to reach you?",
    },
    // Default / general services
    general_project_services: {
      customerName: "e.g. Casey Jones",
      email: "you@example.com",
      preferredContact: "e.g. Email",
    },
  },

  // Project field placeholders by field key and business type
  project: {
    details: {
      contractor_home_improvement: "Describe the project, site conditions, materials, and timeline...",
      creative_marketing_services: "Share the goal, audience, deliverables, and creative direction...",
      consulting_professional_services: "Describe the challenge, goals, timeline, and desired outcomes...",
      event_services_rentals: "Describe the event, style, requirements, and any special requests...",
      cleaning_services: "Describe the space, any problem areas, and special requirements...",
      general_project_services: "Tell us about your project, timeline, and any specific requirements...",
    },
    budgetText: {
      contractor_home_improvement: "e.g. 50,000 - 100,000",
      creative_marketing_services: "e.g. 25,000 - 50,000",
      consulting_professional_services: "e.g. 20,000 - 40,000",
      event_services_rentals: "e.g. 15,000 - 50,000",
      cleaning_services: "e.g. 2,000 - 5,000 per visit",
      general_project_services: "Your budget range",
    },
    requestedDeadline: {
      contractor_home_improvement: "When do you need this completed?",
      creative_marketing_services: "When do you need this delivered?",
      consulting_professional_services: "Preferred start or completion date",
      event_services_rentals: "When is the event?",
      cleaning_services: "When would you like to start?",
      general_project_services: "When do you need this done?",
    },
    // Custom field placeholders
    location: {
      contractor_home_improvement: "Street address, city, or area",
      creative_marketing_services: "City, region, or remote",
      consulting_professional_services: "City or preferred meeting location",
      event_services_rentals: "Venue name and address",
      cleaning_services: "Street address, city, or area",
      general_project_services: "City or service area",
    },
  },
} as const;

export function getContactPlaceholders(
  businessType: StarterTemplateBusinessType,
): { customerName: string; email: string; preferredContact: string } {
  return placeholderDefinitions.contact[businessType] ?? placeholderDefinitions.contact.general_project_services;
}

export function getProjectPlaceholder(
  fieldKey: keyof typeof placeholderDefinitions.project,
  businessType: StarterTemplateBusinessType,
): string | undefined {
  const fieldPlaceholders = placeholderDefinitions.project[fieldKey];
  if (!fieldPlaceholders) return undefined;
  return fieldPlaceholders[businessType] ?? fieldPlaceholders.general_project_services;
}

export function createContactFieldConfig(
  businessType: StarterTemplateBusinessType = "general_project_services",
): Record<InquiryContactFieldKey, InquiryContactFieldConfig> {
  const placeholders = getContactPlaceholders(businessType);

  return {
    customerName: {
      label: "Your name",
      placeholder: placeholders.customerName,
      enabled: true,
      required: true,
    },
    email: {
      label: "Email",
      placeholder: placeholders.email,
      enabled: true,
      required: true,
    },
    preferredContact: {
      label: "Preferred contact method",
      placeholder: placeholders.preferredContact,
      enabled: true,
      required: true,
    },
  };
}

export function normalizeLegacyContactFieldLabel(
  field: InquiryContactFieldConfig,
): InquiryContactFieldConfig {
  return field;
}
