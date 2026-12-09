/**
 * Default inquiry form configs: per-business-type field factories,
 * placeholders, and contact-field defaults.
 */

import {
  getStarterTemplateBusinessType,
  type StarterTemplateBusinessType,
} from "@/features/businesses/starter-templates";
import {
  getRecommendedStarterWorkflow,
} from "@/features/businesses/starter-workflows";
import {
  normalizeBusinessType,
} from "@/features/inquiries/business-types";
import type {
  InquiryFormConfig,
  InquiryFormFieldDefinition,
} from "./form-config-types";
import {
  createContactFieldConfig,
  getDefaultInquiryFormGroupLabels,
  type CreateInquiryFormConfigDefaultsInput,
} from "./form-config-defaults-shared";
import { createGeneralProjectServicesFields } from "./form-config-defaults-general";
import { createContractorHomeImprovementFields } from "./form-config-defaults-contractor";
import { createCreativeMarketingServicesFields } from "./form-config-defaults-creative";
import { createConsultingProfessionalServicesFields } from "./form-config-defaults-consulting";
import { createEventServicesFields } from "./form-config-defaults-events";
import { createRecurringServiceFields } from "./form-config-defaults-recurring";
export type { CreateInquiryFormConfigDefaultsInput } from "./form-config-defaults-shared";
export { normalizeLegacyContactFieldLabel } from "./form-config-defaults-shared";

export function createInquiryFormConfigDefaults({
  businessType = "general_project_services",
  starterWorkflow,
}: CreateInquiryFormConfigDefaultsInput = {}): InquiryFormConfig {
  const resolvedBusinessType = normalizeBusinessType(businessType);

  // Determine workflow: explicit selection takes precedence,
  // otherwise derive from businessType for backward compatibility
  const effectiveWorkflow =
    starterWorkflow ?? getRecommendedStarterWorkflow(resolvedBusinessType);

  // Map workflow to the legacy template type for field generation
  // This preserves existing field builders while using new workflow concept
  let starterTemplateBusinessType: StarterTemplateBusinessType;

  switch (effectiveWorkflow) {
    case "recurring_service":
      starterTemplateBusinessType = "cleaning_services";
      break;
    case "consultation_proposal":
      starterTemplateBusinessType = "consulting_professional_services";
      break;
    case "project_quote":
    default:
      // For project_quote, use general project fields if business type normally
      // maps to recurring or consultation, otherwise use the business-type-specific
      // template to preserve vertical-appropriate field patterns
      if (
        getRecommendedStarterWorkflow(resolvedBusinessType) !== "project_quote"
      ) {
        // This business type normally uses a different workflow,
        // so use general project fields for project_quote
        starterTemplateBusinessType = "general_project_services";
      } else {
        // This business type naturally uses project_quote workflow,
        // so use its specific template
        starterTemplateBusinessType = getStarterTemplateBusinessType(resolvedBusinessType);
      }
      break;
  }

  let projectFields: InquiryFormFieldDefinition[];

  switch (starterTemplateBusinessType) {
    case "creative_marketing_services":
      projectFields = createCreativeMarketingServicesFields();
      break;
    case "consulting_professional_services":
      projectFields = createConsultingProfessionalServicesFields();
      break;
    case "contractor_home_improvement":
      projectFields = createContractorHomeImprovementFields();
      break;
    case "event_services_rentals":
      projectFields = createEventServicesFields();
      break;
    case "cleaning_services":
      projectFields = createRecurringServiceFields();
      break;
    case "general_project_services":
    default:
      projectFields = createGeneralProjectServicesFields(starterTemplateBusinessType);
      break;
  }

  return {
    version: 1,
    businessType: resolvedBusinessType,
    groupLabels: getDefaultInquiryFormGroupLabels(resolvedBusinessType),
    contactFields: createContactFieldConfig(starterTemplateBusinessType),
    projectFields,
  };
}
