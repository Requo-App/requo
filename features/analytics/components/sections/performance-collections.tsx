/** Performance collections row: AR aging and payment mix. */

import {
  formatDays,
  formatNumber,
} from "@/features/analytics/format";

import { AnalyticsCard } from "../primitives/analytics-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";
import { BarList, type BarListItem } from "../primitives/bar-list";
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
// Collections and payment mix
// ---------------------------------------------------------------------------

export async function PerformanceCollectionsRow(props: PerformanceSectionProps) {
  const data = await props.dataPromise;
  const { collections, paymentMix } = data;
  const paidCount = collections.onTimeCount + collections.lateCount;
  if (paidCount === 0 && collections.partialCount === 0 && paymentMix.length === 0) {
    return null;
  }

  const mixItems: BarListItem[] = paymentMix.map((item) => ({
    key: item.label,
    label: item.label,
    value: formatNumber(item.count),
    share: item.share,
    href: item.href,
    meta: item.detail,
  }));

  return (
    <AnalyticsRow>
      <AnalyticsCard
        className={analyticsCol(6)}
        title="Collection velocity"
        description="How quickly payments land after an invoice is sent and due."
      >
        <StatGrid columns={2}>
          <Stat
            label="Avg days to pay"
            value={formatDays(collections.averageDaysToPay)}
            caption="Invoice sent → payment received"
          />
          <Stat
            label="Avg days late"
            value={formatDays(collections.averageDaysLate)}
            caption="Only for payments past the due date"
            valueClassName={
              collections.averageDaysLate && collections.averageDaysLate > 0
                ? "text-warning-ink"
                : undefined
            }
          />
          <Stat
            label="On time"
            value={formatNumber(collections.onTimeCount)}
            caption="Payments on or before the due date"
            valueClassName="text-success-ink"
          />
          <Stat
            label="Late"
            value={formatNumber(collections.lateCount)}
            caption="Payments after the due date"
            valueClassName={
              collections.lateCount > 0 ? "text-warning-ink" : undefined
            }
          />
        </StatGrid>
      </AnalyticsCard>

      <AnalyticsCard
        className={analyticsCol(6)}
        title="Payment mix"
        description="Recorded payments in this period by method."
      >
        <BarList
          items={mixItems}
          emptyLabel="No payments recorded in this period."
        />
      </AnalyticsCard>
    </AnalyticsRow>
  );
}
