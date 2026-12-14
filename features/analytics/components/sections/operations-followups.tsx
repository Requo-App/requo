/** Operations follow-up row: follow-up health and effectiveness cards. */

import {
  formatDuration,
  formatNumber,
  formatPercent,
} from "@/features/analytics/format";
import { getFollowUpsListHref } from "@/features/analytics/lib/links";
import type {
  FollowUpEffectivenessData,
} from "@/features/analytics/types";

import { AnalyticsCard } from "../primitives/analytics-card";
import { AnalyticsChartCard } from "../primitives/analytics-chart-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";
import { DataTable } from "../primitives/data-table";
import { Stat, StatGrid } from "../primitives/stat";
import { FollowUpComparisonChart } from "../charts/follow-up-comparison-chart";
import { AnalyticsRangeEmpty } from "../states/analytics-empty";

import type { OperationsSectionProps } from "./operations";

export async function OperationsEmptyGuard(props: OperationsSectionProps) {
  const data = await props.dataPromise;
  if (data.hasData) return null;

  return <AnalyticsRangeEmpty />;
}

// ---------------------------------------------------------------------------
// Follow-up health and effectiveness
// ---------------------------------------------------------------------------

export async function OperationsFollowUpRow(props: OperationsSectionProps) {
  const data = await props.dataPromise;
  const { followUp } = data;
  const backlog = followUp.pending + followUp.completed + followUp.skipped;
  const hasHealth = backlog > 0 || followUp.overdue > 0;
  const { withFollowUp, withoutFollowUp } = data.effectiveness;
  const hasEffectiveness = withFollowUp.sent + withoutFollowUp.sent > 0;

  if (!hasHealth && !hasEffectiveness) return null;

  return (
    <AnalyticsRow>
      {hasHealth ? (
        <AnalyticsCard
          className={analyticsCol(hasEffectiveness ? 6 : 12)}
          title="Follow-up health"
          description="Current backlog plus everything completed or skipped in the selected period."
        >
          <StatGrid columns={2}>
            <Stat
              label="Pending"
              value={formatNumber(followUp.pending)}
              caption="Still waiting to be sent"
              href={getFollowUpsListHref(props.businessSlug, { status: "pending" })}
            />
            <Stat
              label="Overdue"
              value={formatNumber(followUp.overdue)}
              caption="Past their scheduled date"
              valueClassName={followUp.overdue > 0 ? "text-warning-ink" : undefined}
              href={getFollowUpsListHref(props.businessSlug, {
                status: "pending",
                due: "overdue",
              })}
            />
            <Stat
              label="Completed"
              value={formatNumber(followUp.completed)}
              caption="Sent in this period"
              valueClassName="text-success-ink"
              href={getFollowUpsListHref(props.businessSlug, { status: "completed" })}
            />
            <Stat
              label="Skipped"
              value={formatNumber(followUp.skipped)}
              caption="Ignored in this period"
              href={getFollowUpsListHref(props.businessSlug, { status: "skipped" })}
            />
          </StatGrid>

          <StatGrid columns={3}>
            <Stat
              label="Completion rate"
              value={formatPercent(followUp.completionRate)}
              caption="Completed ÷ completed + skipped"
            />
            <Stat
              label="On-time rate"
              value={formatPercent(followUp.onTimeRate)}
              caption="Completed by the scheduled date"
              valueClassName={
                followUp.onTimeRate >= 0.9 ? "text-success-ink" : undefined
              }
            />
            <Stat
              label="Avg time to complete"
              value={formatDuration(followUp.averageCompletionHours)}
              caption="Created → sent"
            />
          </StatGrid>
        </AnalyticsCard>
      ) : null}

      {hasEffectiveness ? (
        <AnalyticsChartCard
          className={analyticsCol(hasHealth ? 6 : 12)}
          title="Follow-up effectiveness"
          description="Quotes sent in this period, split by whether the quote or its inquiry had at least one follow-up."
          chart={
            <div className="flex min-h-0 flex-1 flex-col gap-4">
              <p className="text-sm text-foreground">
                {effectivenessHeadline(data.effectiveness)}
              </p>
              <FollowUpComparisonChart
                effectiveness={data.effectiveness}
                ariaLabel="Response and acceptance rates with and without follow-ups"
              />
            </div>
          }
          table={
            <DataTable
              columns={[
                { key: "cohort", header: "Cohort" },
                { key: "sent", header: "Sent", align: "end" },
                { key: "responded", header: "Responded", align: "end" },
                { key: "responseRate", header: "Response rate", align: "end" },
                { key: "accepted", header: "Accepted", align: "end" },
                { key: "acceptanceRate", header: "Acceptance", align: "end" },
              ]}
              rows={[
                {
                  cohort: "With follow-up",
                  sent: formatNumber(withFollowUp.sent),
                  responded: formatNumber(withFollowUp.responded),
                  responseRate: formatPercent(withFollowUp.responseRate),
                  accepted: formatNumber(withFollowUp.accepted),
                  acceptanceRate: formatPercent(withFollowUp.acceptanceRate),
                },
                {
                  cohort: "Without follow-up",
                  sent: formatNumber(withoutFollowUp.sent),
                  responded: formatNumber(withoutFollowUp.responded),
                  responseRate: formatPercent(withoutFollowUp.responseRate),
                  accepted: formatNumber(withoutFollowUp.accepted),
                  acceptanceRate: formatPercent(withoutFollowUp.acceptanceRate),
                },
              ]}
            />
          }
        />
      ) : null}
    </AnalyticsRow>
  );
}

function effectivenessHeadline(data: FollowUpEffectivenessData): string {
  const { withFollowUp, withoutFollowUp } = data;

  if (withFollowUp.sent === 0 || withoutFollowUp.sent === 0) {
    return "Not enough quotes in each cohort yet to compare — effectiveness needs quotes sent both with and without a follow-up.";
  }

  if (withoutFollowUp.responseRate === 0) {
    return withFollowUp.responseRate > 0
      ? "Quotes with a follow-up are getting responses; none without one have yet in this period."
      : "Neither cohort has recorded a response yet in this period.";
  }

  const ratio = withFollowUp.responseRate / withoutFollowUp.responseRate;
  if (ratio >= 1.1) {
    return `Quotes with a follow-up get responses ${Math.round(ratio * 10) / 10}× as often in this period.`;
  }
  if (ratio <= 0.9) {
    return "Follow-up quotes are responding less often than untouched quotes in this period — worth reviewing the sequence copy and timing.";
  }
  return "Response rates are close with and without follow-ups in this period.";
}

// ---------------------------------------------------------------------------
// Automation and AI impact
// ---------------------------------------------------------------------------
