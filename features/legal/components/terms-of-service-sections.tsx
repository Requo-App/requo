/** Terms of Service document sections (assembled from part slices). */
import type { LegalDocumentSection } from "@/features/legal/components/legal-document-page";

import { getTermsSectionsPart1 } from "./terms-of-service-sections-part1";
import { getTermsSectionsPart2 } from "./terms-of-service-sections-part2";
import { getTermsSectionsPart3 } from "./terms-of-service-sections-part3";

export function getTermsSections(): LegalDocumentSection[] {
  return [
    ...getTermsSectionsPart1(),
    ...getTermsSectionsPart2(),
    ...getTermsSectionsPart3(),
  ];
}

/** Default snapshot for standalone callers; runtime renders call the getter. */
export const termsSections = getTermsSections();
