/**
 * Solution navigation links, secondary business types, and the canonical
 * solution href builder.
 */
import {
  BriefcaseBusiness,
  CalendarDays,
  Camera,
  House,
  Palette,
  Printer,
} from "lucide-react";
import type { SolutionLink } from "./solutions-data-types";

import type { BusinessType } from "@/features/inquiries/business-types";
export const solutionLinks: readonly SolutionLink[] = [
  {
    slug: "contractors-home-services",
    title: "Contractors & Home Services",
    description: "Remodels, repairs, and installs quoted from site facts.",
    icon: House,
  },
  {
    slug: "creative-marketing",
    title: "Creative & Marketing",
    description: "Briefs, references, and deliverables priced as one project.",
    icon: Palette,
  },
  {
    slug: "professional-it-services",
    title: "Professional & IT Services",
    description: "Discovery turned into a scoped, phased proposal.",
    icon: BriefcaseBusiness,
  },
  {
    slug: "photo-video",
    title: "Photo & Video",
    description: "Dates, coverage, and deliverables approved as one package.",
    icon: Camera,
  },
  {
    slug: "events-rentals",
    title: "Events & Rentals",
    description: "Guest counts, services, and change orders on one record.",
    icon: CalendarDays,
  },
  {
    slug: "custom-fabrication-signage",
    title: "Custom Fabrication & Signage",
    description: "Specs, artwork, and finishing options quoted line by line.",
    icon: Printer,
  },
];

/**
 * Canonical solution → business-type mapping. Marketing positioning only:
 * solutions are display/SEO pages, while `businessTypes` remain the stored
 * taxonomy (`features/inquiries/business-types.ts`). Secondary types stay
 * supported via the general flow but are not primary marketing ICP.
 */

/** Supported but not actively marketed as a primary solution. */
export const secondaryBusinessTypes: readonly BusinessType[] = [
  "cleaning_services",
  "landscaping_outdoor_services",
  "moving_relocation",
  "auto_services",
  "pet_services",
];

/** Fallback for project-based services that fit no specialized category. */
export const fallbackBusinessType: BusinessType = "general_project_services";

export function solutionHref(slug: string) {
  return `/solutions/${slug}`;
}

