/** Terms of Service document sections (assembled from part slices). */
import type { LegalDocumentSection } from "@/features/legal/components/legal-document-page";

import { termsSectionsPart1 } from "./terms-of-service-sections-part1";
import { termsSectionsPart2 } from "./terms-of-service-sections-part2";
import { termsSectionsPart3 } from "./terms-of-service-sections-part3";

export const termsSections: LegalDocumentSection[] = [
  ...termsSectionsPart1,
  ...termsSectionsPart2,
  ...termsSectionsPart3,
];
