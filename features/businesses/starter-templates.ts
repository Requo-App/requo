import type { BusinessType } from "@/features/inquiries/business-types";

export const starterTemplateBusinessTypes = [
  "creative_marketing_services",
  "consulting_professional_services",
  "contractor_home_improvement",
  "event_services_rentals",
  "cleaning_services",
  "general_project_services",
] as const satisfies readonly BusinessType[];

export type StarterTemplateBusinessType =
  (typeof starterTemplateBusinessTypes)[number];

const starterTemplateStatusSummary =
  "Uses the built-in lead stages: New, Waiting, Quoted, Won, and Lost.";
const defaultStarterQuoteValidityDays = 14;

type StarterTemplateDefinition = {
  businessType: StarterTemplateBusinessType;
  label: string;
  description: string;
  helperText?: string;
  recommendedFields: readonly string[];
  statusSummary: string;
  defaultQuoteNotes: string;
  defaultQuoteValidityDays: number;
  matchesBusinessTypes: readonly BusinessType[];
};

export const starterTemplateDefinitions: Record<
  StarterTemplateBusinessType,
  StarterTemplateDefinition
> = {
  creative_marketing_services: {
    businessType: "creative_marketing_services",
    label: "Agency / Studio",
    description:
      "Captures a single project brief plus timing and references so you can scope and price creative work faster.",
    helperText:
      "Starts with one project brief field and quote notes for scoped creative work.",
    recommendedFields: [
      "Project brief",
      "Target date",
      "Where this will be used",
      "Budget",
      "Reference files",
    ],
    statusSummary: starterTemplateStatusSummary,
    defaultQuoteNotes: "",
    defaultQuoteValidityDays: defaultStarterQuoteValidityDays,
    matchesBusinessTypes: [
      "creative_marketing_services",
      "web_it_services",
    ],
  },
  consulting_professional_services: {
    businessType: "consulting_professional_services",
    label: "Consultant / Professional Services",
    description:
      "Qualifies leads with discovery questions so you can scope the right engagement before pricing.",
    helperText:
      "Starts with discovery-focused fields and quote notes for advisory engagements.",
    recommendedFields: [
      "Challenge or goal",
      "Preferred format",
      "Participant count",
      "Desired start date",
      "Budget",
      "Reference files",
    ],
    statusSummary: starterTemplateStatusSummary,
    defaultQuoteNotes: "",
    defaultQuoteValidityDays: defaultStarterQuoteValidityDays,
    matchesBusinessTypes: ["consulting_professional_services"],
  },
  contractor_home_improvement: {
    businessType: "contractor_home_improvement",
    label: "Contractor / Home Service",
    description:
      "Collects site details, photos, and timing so you can estimate on-site work accurately.",
    helperText:
      "Starts with project and site fields and quote notes for on-site work.",
    recommendedFields: [
      "Project details",
      "Service location",
      "Location type",
      "Preferred visit or start date",
      "Access notes",
      "Target completion",
      "Photos or plans",
    ],
    statusSummary: starterTemplateStatusSummary,
    defaultQuoteNotes: "",
    defaultQuoteValidityDays: defaultStarterQuoteValidityDays,
    matchesBusinessTypes: [
      "contractor_home_improvement",
      "fabrication_custom_build",
      "repair_services",
      "moving_relocation",
      "auto_services",
    ],
  },
  event_services_rentals: {
    businessType: "event_services_rentals",
    label: "Event / Production",
    description:
      "Captures event dates, venues, and requirements so you can quote coverage or services quickly.",
    helperText:
      "Starts with event-focused fields for shoots, productions, and event services.",
    recommendedFields: [
      "Event details",
      "Event or shoot date",
      "Venue or location",
      "Duration",
      "Guest or attendee count",
      "Reference files",
    ],
    statusSummary: starterTemplateStatusSummary,
    defaultQuoteNotes: "",
    defaultQuoteValidityDays: defaultStarterQuoteValidityDays,
    matchesBusinessTypes: [
      "event_services_rentals",
      "photo_video_production",
    ],
  },
  cleaning_services: {
    businessType: "cleaning_services",
    label: "Recurring Service",
    description:
      "Captures property details and frequency so you can price recurring or scheduled work.",
    helperText:
      "Starts with schedule and property fields for cleaning, maintenance, and recurring services.",
    recommendedFields: [
      "Service details",
      "Service location",
      "Property size",
      "Frequency",
      "Preferred start date",
      "Access notes",
    ],
    statusSummary: starterTemplateStatusSummary,
    defaultQuoteNotes: "",
    defaultQuoteValidityDays: defaultStarterQuoteValidityDays,
    matchesBusinessTypes: [
      "cleaning_services",
      "landscaping_outdoor_services",
      "pet_services",
    ],
  },
  general_project_services: {
    businessType: "general_project_services",
    label: "General Service Business",
    description:
      "Flexible starting point for mixed inquiry types with a clear lead-to-quote workflow.",
    recommendedFields: [
      "Inquiry details",
      "Service location",
      "Preferred timing",
      "Budget range",
      "Reference files",
    ],
    statusSummary: starterTemplateStatusSummary,
    defaultQuoteNotes: "",
    defaultQuoteValidityDays: defaultStarterQuoteValidityDays,
    matchesBusinessTypes: [
      "general_project_services",
      "print_signage",
    ],
  },
};

const starterTemplateOptionSource = starterTemplateBusinessTypes.map(
  (businessType) => starterTemplateDefinitions[businessType],
);

export const starterTemplateOptions = starterTemplateOptionSource.map(
  (template) => ({
    value: template.businessType,
    label: template.label,
    description: template.description,
    searchText: [
      template.label,
      template.description,
      template.helperText,
      ...template.recommendedFields,
    ].join(" "),
  }),
);

export function getStarterTemplateDefinition(
  businessType: BusinessType,
): StarterTemplateDefinition {
  return starterTemplateDefinitions[getStarterTemplateBusinessType(businessType)];
}

export function getStarterTemplateBusinessType(
  businessType: BusinessType,
): StarterTemplateBusinessType {
  return (
    starterTemplateBusinessTypes.find((templateBusinessType) =>
      starterTemplateDefinitions[templateBusinessType].matchesBusinessTypes.includes(
        businessType,
      ),
    ) ?? "general_project_services"
  );
}
