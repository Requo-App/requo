
import type { AnalyticsWindow } from "@/features/analytics/lib/window";
import type {
  PerformanceData,
} from "@/features/analytics/types";

/**
 * Performance tab sections (Pro).
 *
 * One section per Suspense boundary: every export awaits the shared
 * `getPerformanceData` promise, so the first boundary to render starts the
 * query and the rest resolve from the same in-flight promise. Sections stay
 * resilient in isolation — each one re-checks the slice it renders. The
 * `PerformanceEmptyGuard` renders the range-empty state once instead of every
 * card repeating "no data".
 *
 * Rows are symmetric: two cards of six columns, one card of twelve, or three
 * cards of four. A row whose second card has no data gives its remaining
 * card the full width instead of leaving a hole.
 */

export type PerformanceSectionProps = {
  dataPromise: Promise<PerformanceData>;
  businessSlug: string;
  window: AnalyticsWindow;
};

/** Renders the quiet-range state; every other section skips its card. */

export { PerformanceEmptyGuard, PerformanceFunnelRow } from "./performance-funnel";
export { PerformanceServicesRow } from "./performance-services";
export { PerformanceTimingRow } from "./performance-timing";
export { PerformanceCollectionsRow } from "./performance-collections";
export { PerformanceBenchmarksRow } from "./performance-benchmarks";
export { PerformanceReportsRow } from "./performance-reports";
export { PerformanceAudienceRow } from "./performance-audience";
export { PerformanceLiveRow } from "./performance-live";
