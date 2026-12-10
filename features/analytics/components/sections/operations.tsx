
import type { AnalyticsWindow } from "@/features/analytics/lib/window";
import type {
  OperationsData,
} from "@/features/analytics/types";

/**
 * Operations tab sections (Pro).
 *
 * Each export is an independent Suspense boundary over the shared
 * `getOperationsData` promise. Sections that can be individually empty
 * (automation, AI, agent, email, vertical workflows) hide their card rather
 * than render zeroes; the `OperationsEmptyGuard` covers a fully quiet range.
 *
 * Rows are symmetric: two cards of six columns each.
 */

export type OperationsSectionProps = {
  dataPromise: Promise<OperationsData>;
  businessSlug: string;
  window: AnalyticsWindow;
};

export { OperationsAutomationRow } from "./operations-automation";
export { OperationsAssistantRow } from "./operations-assistant";
export { OperationsDeliveryRow } from "./operations-delivery";
export { OperationsEmptyGuard, OperationsFollowUpRow } from "./operations-followups";
