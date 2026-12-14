/** Performance services row. */
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { MobileRecordRow } from "@/components/shared/mobile-record-row";
import {
  formatMoney,
  formatNumber,
  formatPercent,
} from "@/features/analytics/format";
import {
  getInquiriesListHref,
} from "@/features/analytics/lib/links";
import type {
  ServicePerformanceRow,
} from "@/features/analytics/types";

import { AnalyticsCard } from "../primitives/analytics-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";
import { DataTable } from "../primitives/data-table";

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
// Services
// ---------------------------------------------------------------------------

function ServiceMobileRow({
  row,
  businessSlug,
  currency,
}: {
  row: ServicePerformanceRow;
  businessSlug: string;
  currency: string;
}) {
  return (
    <MobileRecordRow
      id={row.serviceSlug}
      href={getInquiriesListHref(businessSlug, { form: row.serviceSlug })}
      title={row.name}
      subtitle={`${formatPercent(row.winRate)} win rate · ${formatMoney(row.avgAcceptedValueInCents, currency)} average won`}
      statusBadge={<Badge variant="secondary">{formatNumber(row.quotesSent)} quotes</Badge>}
      metadata={
        <>
          <span>{formatNumber(row.visitors)} visitors</span>
          <span aria-hidden className="text-muted-foreground/40">·</span>
          <span>{formatNumber(row.inquiries)} submissions</span>
          <span aria-hidden className="text-muted-foreground/40">·</span>
          <span>{formatPercent(row.conversionRate)} conversion</span>
        </>
      }
    />
  );
}

export async function PerformanceServicesRow(props: PerformanceSectionProps) {
  const data = await props.dataPromise;
  if (!data.hasData || data.services.length === 0) return null;
  const { currency } = data;

  return (
    <AnalyticsRow>
      <AnalyticsCard
        className={analyticsCol(12)}
        title="Service performance"
        description="How each service page converts visitors into inquiries, quotes, and won work."
        info="Win rate here is accepted quotes ÷ quotes sent, which is not the same as the win rate over decided quotes."
        bodyClassName="gap-0"
      >
        <div className="flex flex-col gap-2.5 lg:hidden">
          {data.services.map((row) => (
            <ServiceMobileRow
              key={row.serviceSlug}
              row={row}
              businessSlug={props.businessSlug}
              currency={currency}
            />
          ))}
        </div>

        <div className="hidden min-w-0 lg:block">
          <DataTable
            minWidthClassName="min-w-[46rem]"
            columns={[
              { key: "service", header: "Service" },
              { key: "visitors", header: "Visitors", align: "end" },
              { key: "submissions", header: "Submissions", align: "end" },
              { key: "conversion", header: "Conv.", align: "end" },
              { key: "quotes", header: "Quotes", align: "end" },
              {
                key: "winRate",
                header: "Win rate",
                align: "end",
                headerHint:
                  "Accepted quotes ÷ quotes sent for this service in the selected period.",
              },
              { key: "avgWon", header: "Avg won", align: "end" },
            ]}
            rows={data.services.map((row) => ({
              service: (
                <Link
                  href={getInquiriesListHref(props.businessSlug, { form: row.serviceSlug })}
                  className="inline-flex items-center gap-1 rounded-sm outline-none transition-colors hover:text-primary-ink focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {row.name}
                </Link>
              ),
              visitors: formatNumber(row.visitors),
              submissions: formatNumber(row.inquiries),
              conversion: formatPercent(row.conversionRate),
              quotes: formatNumber(row.quotesSent),
              winRate: formatPercent(row.winRate),
              avgWon: formatMoney(row.avgAcceptedValueInCents, currency),
            }))}
          />
        </div>
      </AnalyticsCard>
    </AnalyticsRow>
  );
}
