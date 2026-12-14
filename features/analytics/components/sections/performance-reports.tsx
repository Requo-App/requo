/** Performance tracking-notes and scheduled-reports row. */

import { Badge } from "@/components/ui/badge";
import {
  formatDayLabel,
} from "@/features/analytics/format";

import { AnalyticsCard } from "../primitives/analytics-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";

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

import type { PerformanceSectionProps } from "./performance";
// ---------------------------------------------------------------------------
// Tracking notes and scheduled reports
// ---------------------------------------------------------------------------

export async function PerformanceReportsRow(props: PerformanceSectionProps) {
  const data = await props.dataPromise;
  const hasNotes = data.annotations.length > 0;
  const hasReports = data.scheduledReports.length > 0;
  if (!hasNotes && !hasReports) return null;

  return (
    <AnalyticsRow>
      {hasNotes ? (
        <AnalyticsCard
          className={analyticsCol(hasReports ? 6 : 12)}
          title="Tracking notes"
          description="Annotations recorded inside this period."
          bodyClassName="gap-0"
        >
          <ul className="flex flex-col">
            {data.annotations.map((annotation) => (
              <li
                key={annotation.id}
                className="flex items-center gap-2.5 border-b border-border/50 py-2.5 last:border-0"
              >
                <span
                  className="size-2.5 shrink-0 rounded-full bg-primary"
                  style={
                    annotation.color ? { backgroundColor: annotation.color } : undefined
                  }
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                  {annotation.label}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {formatDayLabel(annotation.date)}
                </span>
              </li>
            ))}
          </ul>
        </AnalyticsCard>
      ) : null}

      {hasReports ? (
        <AnalyticsCard
          className={analyticsCol(hasNotes ? 6 : 12)}
          title="Scheduled reports"
          description="Digests emailed to your team on a schedule."
        >
          <ul className="flex flex-col gap-4">
            {data.scheduledReports.map((report) => (
              <li key={report.id} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-sm text-foreground">
                    {report.recipientEmails.join(", ")}
                  </span>
                  <Badge variant={report.enabled ? "secondary" : "outline"}>
                    {report.enabled ? "Enabled" : "Paused"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {report.schedule} · {report.timezone}
                  {report.lastSentAt
                    ? ` · Last sent ${formatDayLabel(report.lastSentAt.slice(0, 10))}`
                    : " · Never sent yet"}
                </p>
              </li>
            ))}
          </ul>
        </AnalyticsCard>
      ) : null}
    </AnalyticsRow>
  );
}

