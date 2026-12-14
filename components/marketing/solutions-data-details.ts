/**
 * Per-slug solution landing content: hero, workflow, proof, FAQ, demo
 * tabs, and customer-view mocks for every solution page.
 */
import type { SolutionDetail } from "./solutions-data-types";
import { contractorsDetail } from "./solutions-data-detail-contractors";
import { creativeDetail } from "./solutions-data-detail-creative";
import { eventsDetail } from "./solutions-data-detail-events";
import { fabricationDetail } from "./solutions-data-detail-fabrication";
import { itServicesDetail } from "./solutions-data-detail-it-services";
import { photoVideoDetail } from "./solutions-data-detail-photo-video";

export const solutionDetails: Record<string, SolutionDetail> = {
  ...contractorsDetail,
  ...creativeDetail,
  ...itServicesDetail,
  ...photoVideoDetail,
  ...eventsDetail,
  ...fabricationDetail,
};

export function getSolutionDetail(slug: string): SolutionDetail | undefined {
  return solutionDetails[slug];
}

