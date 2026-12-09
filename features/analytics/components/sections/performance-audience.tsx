/** Performance audience row: traffic sources and campaigns. */
import Link from "next/link";

import {
  formatMoney,
  formatNumber,
  formatPercent,
} from "@/features/analytics/format";
import {
  getQuotesListHref,
} from "@/features/analytics/lib/links";

import { AnalyticsCard } from "../primitives/analytics-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";
import { AnalyticsTabbedCard } from "../primitives/analytics-tabbed-card";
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
// Audience
// ---------------------------------------------------------------------------

export async function PerformanceAudienceRow(props: PerformanceSectionProps) {
  const data = await props.dataPromise;
  if (!data.hasData) return null;

  const { currency, repeat, topCustomers } = data;
  const returningShare =
    repeat.revenueInCents > 0
      ? repeat.returningRevenueInCents / repeat.revenueInCents
      : 0;

  const hasCustomers = topCustomers.length > 0;

  const sourceItems: BarListItem[] = data.sources.map((item) => ({
    key: `source-${item.label}`,
    label: item.label,
    value: formatNumber(item.count),
    share: item.share,
    href: item.href,
  }));

  const campaignItems: BarListItem[] = data.campaigns.map((item) => ({
    key: `campaign-${item.label}`,
    label: item.label,
    value: formatNumber(item.count),
    share: item.share,
    href: item.href,
  }));

  const customerItems: BarListItem[] = topCustomers.map((item) => ({
    key: `customer-${item.label}`,
    label: item.label,
    value: formatMoney(item.valueInCents ?? 0, currency),
    share: item.share,
    href: item.href,
    meta: item.detail
      ? `${item.detail} · ${formatNumber(item.count)} ${
          item.count === 1 ? "quote" : "quotes"
        }`
      : `${formatNumber(item.count)} ${item.count === 1 ? "quote" : "quotes"}`,
  }));

  return (
    <AnalyticsRow>
      <AnalyticsTabbedCard
        className={analyticsCol(4)}
        title="Traffic sources"
        description="Where the service-page views came from. Direct means no referrer was recorded."
        info="Referrer domains on service-page views. Campaign rows come from UTM-tagged views, grouped by source and campaign."
        tabs={[
          {
            id: "referrers",
            label: "Referrers",
            chart: (
              <BarList
                items={sourceItems}
                emptyLabel="No form views in this period."
              />
            ),
          },
          {
            id: "campaigns",
            label: "Campaigns",
            chart: (
              <BarList
                items={campaignItems}
                emptyLabel="No UTM-tagged views in this period."
              />
            ),
          },
        ]}
      />

      <AnalyticsCard
        className={analyticsCol(4)}
        title="New vs returning"
        description="Returning means the email had an earlier inquiry with this business."
      >
        <StatGrid columns={2}>
          <Stat
            label="New inquiries"
            value={formatNumber(repeat.newInquiries)}
            caption={`${formatPercent(repeat.newWinRate)} win rate`}
          />
          <Stat
            label="Returning inquiries"
            value={formatNumber(repeat.returningInquiries)}
            caption={`${formatPercent(repeat.returningWinRate)} win rate`}
          />
          <Stat
            label="Returning revenue"
            value={formatMoney(repeat.returningRevenueInCents, currency)}
            caption={`${formatPercent(returningShare)} of won value`}
          />
          <Stat
            label="Total won"
            value={formatMoney(repeat.revenueInCents, currency)}
            caption="Accepted value in this period"
          />
        </StatGrid>
      </AnalyticsCard>

      <AnalyticsCard
        className={analyticsCol(4)}
        title="Top customers"
        description="Won value by customer in this period."
        action={
          <Link
            href={getQuotesListHref(props.businessSlug, { status: "accepted" })}
            className="text-sm font-medium text-primary-ink outline-none transition-colors hover:text-primary-ink/80 focus-visible:ring-2 focus-visible:ring-ring"
          >
            Won quotes
          </Link>
        }
      >
        <BarList
          items={customerItems}
          emptyLabel={
            hasCustomers ? "No won quotes in this period." : "No won quotes yet."
          }
        />
      </AnalyticsCard>
    </AnalyticsRow>
  );
}

