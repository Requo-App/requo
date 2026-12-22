/** Performance timing row: response/quote/view/decision metrics. */

import {
  formatDuration,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPercentValue,
  formatSpeedDelta,
  getDeltaSentiment,
} from "@/features/analytics/format";
import type {
  PerformanceData,
} from "@/features/analytics/types";

import { AnalyticsCard } from "../primitives/analytics-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";
import { Stat, StatGrid } from "../primitives/stat";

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
// Timing, quote value, discounting
// ---------------------------------------------------------------------------

function TimingStat({
  metric,
}: {
  metric: PerformanceData["timing"][number];
}) {
  const delta = formatSpeedDelta(metric.hours, metric.priorHours);
  const hasCompare = metric.hours !== null && metric.priorHours !== null;

  return (
    <Stat
      label={metric.label}
      value={formatDuration(metric.hours)}
      caption={metric.description}
      delta={hasCompare ? delta.label : null}
      deltaDirection={delta.direction}
      deltaSentiment={getDeltaSentiment(delta.direction, true)}
    />
  );
}

export async function PerformanceTimingRow(props: PerformanceSectionProps) {
  const data = await props.dataPromise;
  if (!data.hasData) return null;
  if (data.timing.every((metric) => metric.hours === null)) return null;

  const { currency, values, discounts } = data;
  const discountShare =
    discounts.quotedCount > 0
      ? discounts.discountedCount / discounts.quotedCount
      : 0;

  return (
    <AnalyticsRow>
      <AnalyticsCard
        className={analyticsCol(6)}
        title="Response and turnaround"
        description="Averages from inquiry submitted to each milestone. Lower is better."
        info="Each figure is the average time between the inquiry arriving and the milestone being reached."
      >
        <StatGrid columns={2}>
          {data.timing.map((metric) => (
            <TimingStat key={metric.key} metric={metric} />
          ))}
        </StatGrid>
      </AnalyticsCard>

      <AnalyticsCard
        className={analyticsCol(6)}
        title="Quote value and discounting"
        description="What was quoted in this period, and how much of it was given away."
        info="Quoted is the total value of the quotes sent. Discounts are measured against the subtotal of those quotes."
        footer={
          <>
            <span>
              Accepted {formatMoney(values.acceptedInCents, currency)}
            </span>
            <span aria-hidden>·</span>
            <span>Declined {formatMoney(values.rejectedInCents, currency)}</span>
            <span aria-hidden>·</span>
            <span>Expired {formatMoney(values.expiredInCents, currency)}</span>
          </>
        }
      >
        <StatGrid columns={3}>
          <Stat
            label="Quoted"
            value={formatMoney(values.quotedInCents, currency)}
            caption="Total value of quotes sent"
          />
          <Stat
            label="Avg accepted deal"
            value={formatMoney(values.averageAcceptedInCents, currency)}
            caption="Average won quote value"
          />
          <Stat
            label="Avg invoice"
            value={formatMoney(values.averageInvoiceInCents, currency)}
            caption={`Includes ${formatMoney(values.taxInCents, currency)} tax`}
          />
          <Stat
            label="Discounted quotes"
            value={formatNumber(discounts.discountedCount)}
            caption={`of ${formatNumber(discounts.quotedCount)} sent (${formatPercent(discountShare)})`}
          />
          <Stat
            label="Average discount"
            value={formatPercentValue(discounts.averageDiscountPercent)}
            caption="Discount ÷ subtotal across sent quotes"
          />
          <Stat
            label="Total discount"
            value={formatMoney(discounts.totalDiscountInCents, currency)}
            caption="Value given away in this period"
          />
        </StatGrid>
      </AnalyticsCard>
    </AnalyticsRow>
  );
}
