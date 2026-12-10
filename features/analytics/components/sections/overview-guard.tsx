/** Overview empty-state guard and window-activity predicate. */

import type { OverviewData } from "@/features/analytics/types";

import { AnalyticsFirstRunEmpty, AnalyticsRangeEmpty } from "../states/analytics-empty";
import type { OverviewSectionProps } from "./overview";

export function hasWindowActivity(data: OverviewData): boolean {
  const { current } = data;
  return (
    current.visitors > 0 ||
    current.inquiries > 0 ||
    current.quotesSent > 0 ||
    current.invoicedInCents > 0
  );
}

/**
 * Quiet-state guard: first-run and empty-window states render once at the top
 * instead of every card repeating "no data".
 */
export async function OverviewEmptyGuard(props: OverviewSectionProps) {
  const data = await props.dataPromise;
  if (!data.hasAnyActivity) {
    return <AnalyticsFirstRunEmpty businessSlug={props.businessSlug} />;
  }
  if (!hasWindowActivity(data)) {
    return <AnalyticsRangeEmpty />;
  }
  return null;
}

/** The KPI tiles for the overview strip. */
