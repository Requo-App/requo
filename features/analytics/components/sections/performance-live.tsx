/** Performance live row: receivables and quote backlog. */
import Link from "next/link";

import {
  formatMoney,
  formatNumber,
} from "@/features/analytics/format";
import {
  getQuotesListHref,
} from "@/features/analytics/lib/links";

import { AgingList } from "../primitives/aging-list";
import { AnalyticsCard } from "../primitives/analytics-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";
import { EmptyState } from "../primitives/empty-state";
import { Stat } from "../primitives/stat";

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
// Live: receivables and quote backlog
// ---------------------------------------------------------------------------

export async function PerformanceLiveRow(props: PerformanceSectionProps) {
  const data = await props.dataPromise;
  const { currency } = data;

  const backlogTotal = data.aging.reduce((sum, bucket) => sum + bucket.count, 0);
  const backlogValue = data.aging.reduce(
    (sum, bucket) => sum + bucket.valueInCents,
    0,
  );
  const hasBacklog = backlogTotal > 0 || data.expiring.count > 0;

  if (!hasBacklog) return null;

  return (
    <AnalyticsRow>
      <AnalyticsCard
        className={analyticsCol(12)}
        title="Open quote backlog"
        description="Unanswered quotes by age since they were sent — the live backlog, not the selected range."
        action={
          <Link
            href={getQuotesListHref(props.businessSlug, { status: "sent" })}
            className="text-sm font-medium text-primary-ink outline-none transition-colors hover:text-primary-ink/80 focus-visible:ring-2 focus-visible:ring-ring"
          >
            Sent quotes
          </Link>
        }
        footer={
          <>
            <span>
              {formatNumber(data.expiring.count)}{" "}
              {data.expiring.count === 1 ? "quote" : "quotes"} worth{" "}
              {formatMoney(data.expiring.valueInCents, currency)} at risk
            </span>
            <span aria-hidden>·</span>
            <span>expiring within 7 days</span>
          </>
        }
        bodyClassName="gap-6 lg:flex-row lg:items-start lg:gap-10"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="meta-label">By age</span>
          {backlogTotal > 0 ? (
            <AgingList
              buckets={data.aging}
              currency={currency}
              emptyLabel="No unanswered quotes."
            />
          ) : (
            <EmptyState label="No unanswered quotes right now." />
          )}
        </div>
        <div className="flex min-w-0 shrink-0 flex-col gap-4 lg:w-64">
          <Stat
            label="Open quotes"
            value={formatNumber(backlogTotal)}
            caption="Sent and still unanswered"
          />
          <Stat
            label="Value at risk"
            value={formatMoney(backlogValue, currency)}
            caption="Total value of the open backlog"
          />
          <Stat
            label="Expiring in 7 days"
            value={formatNumber(data.expiring.count)}
            caption={formatMoney(data.expiring.valueInCents, currency)}
            valueClassName={
              data.expiring.count > 0 ? "text-warning-ink" : undefined
            }
          />
        </div>
      </AnalyticsCard>
    </AnalyticsRow>
  );
}

