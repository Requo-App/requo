/** Performance funnel row: quote funnel and win-rate breakdowns. */

import {
  formatNumber,
  formatPercent,
} from "@/features/analytics/format";

import { AnalyticsCard } from "../primitives/analytics-card";
import { AnalyticsChartCard } from "../primitives/analytics-chart-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";
import { BarList, type BarListItem } from "../primitives/bar-list";
import { DataTable } from "../primitives/data-table";
import { Funnel } from "../primitives/funnel";
import { AnalyticsRangeEmpty } from "../states/analytics-empty";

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
export async function PerformanceEmptyGuard(props: PerformanceSectionProps) {
  const data = await props.dataPromise;
  if (data.hasData) return null;

  return <AnalyticsRangeEmpty />;
}

// ---------------------------------------------------------------------------
// Quote funnel and win-rate breakdown
// ---------------------------------------------------------------------------

export async function PerformanceFunnelRow(props: PerformanceSectionProps) {
  const data = await props.dataPromise;
  if (!data.hasData) return null;

  const first = data.quoteFunnel[0]?.count ?? 0;
  const hasWinRates =
    data.winRates.byService.length > 0 || data.winRates.bySource.length > 0;

  const funnelCard = (
    <AnalyticsChartCard
      className={analyticsCol(hasWinRates ? 6 : 12)}
      title="Quote funnel"
      description="Sent → viewed → responded → accepted, with step conversion so drop-off is visible."
      info="Every quote sent in the period, in order. The muted line under a stage is the conversion from the stage before it."
      chart={
        <Funnel
          steps={data.quoteFunnel}
          ariaLabel={`Quote funnel for ${props.window.label}`}
        />
      }
      table={
        <DataTable
          columns={[
            { key: "step", header: "Stage" },
            { key: "count", header: "Quotes", align: "end" },
            { key: "share", header: "Of sent", align: "end" },
          ]}
          rows={data.quoteFunnel.map((step) => ({
            step: step.label,
            count: formatNumber(step.count),
            share: first > 0 ? formatPercent(step.count / first) : "—",
          }))}
        />
      }
    />
  );

  if (!hasWinRates) {
    return <AnalyticsRow>{funnelCard}</AnalyticsRow>;
  }

  const serviceItems: BarListItem[] = data.winRates.byService.map((item) => ({
    key: `service-${item.label}`,
    label: item.label,
    value: formatPercent(item.share),
    share: item.share,
    href: item.href,
    meta: item.detail,
  }));

  const sourceItems: BarListItem[] = data.winRates.bySource.map((item) => ({
    key: `source-${item.label}`,
    label: item.label,
    value: formatPercent(item.share),
    share: item.share,
    href: item.href,
    meta: item.detail,
  }));

  return (
    <AnalyticsRow>
      {funnelCard}
      <AnalyticsCard
        className={analyticsCol(6)}
        title="Win rate by service and source"
        description="Accepted ÷ decided (accepted + rejected + expired) for quotes sent in this period."
        info="Win rate is accepted quotes ÷ decided quotes. A quote is decided once it is accepted, rejected, or expired — quotes still awaiting a decision are excluded."
        bodyClassName="gap-5"
      >
        <div className="flex min-w-0 flex-col gap-2">
          <span className="meta-label">By service</span>
          <BarList
            items={serviceItems}
            emptyLabel="No decided quotes by service yet."
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="meta-label">By inquiry source</span>
          <BarList
            items={sourceItems}
            emptyLabel="No decided quotes by source yet."
          />
        </div>
      </AnalyticsCard>
    </AnalyticsRow>
  );
}
