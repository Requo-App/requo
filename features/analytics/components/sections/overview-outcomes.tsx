/** Overview outcomes, live activity, and usage cards. */
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FeatureGate } from "@/features/entitlements";
import { chartSemantic } from "@/features/analytics/lib/chart-theme";
import {
  formatMoney,
  formatNumber,
  formatPercent,
} from "@/features/analytics/format";
import { getInvoicesListHref } from "@/features/analytics/lib/links";

import { AgingList } from "../primitives/aging-list";
import { AnalyticsCard } from "../primitives/analytics-card";
import { AnalyticsChartCard } from "../primitives/analytics-chart-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";
import { AttentionList } from "../primitives/attention-list";
import { DataTable } from "../primitives/data-table";
import { EmptyState } from "../primitives/empty-state";
import { Stat, StatGrid } from "../primitives/stat";
import { UsageMeter } from "../primitives/usage-meter";
import { Donut } from "../primitives/donut";
import type { OverviewSectionProps } from "./overview";
import { hasWindowActivity } from "./overview-guard";

export async function OverviewOutcomesCard(props: OverviewSectionProps) {
  const data = await props.dataPromise;
  const total = data.outcomes.reduce((sum, slice) => sum + slice.count, 0);
  if (!hasWindowActivity(data)) return null;

  const { currency } = data;

  const slices = data.outcomes.map((slice) => ({
    key: slice.key,
    label: slice.label,
    count: slice.count,
    share: slice.share,
    color: chartSemantic(
      slice.key === "accepted"
        ? "accepted"
        : slice.key === "rejected"
          ? "rejected"
          : slice.key === "expired"
            ? "expired"
            : "pending",
    ),
    value:
      slice.valueInCents === undefined
        ? undefined
        : formatMoney(slice.valueInCents, currency),
  }));

  return (
    <AnalyticsChartCard
      className={analyticsCol(6)}
      title="Quote outcomes"
      description="How customers responded to the quotes sent in this period."
      info="Every quote sent in the period, split by the response it received. The value is the money behind each outcome — a quote sent earlier and accepted now lands under Revenue won instead."
      footer={
        <>
          <span>
            {formatNumber(total)} quotes sent
          </span>
          <span aria-hidden>·</span>
          <span>
            {formatPercent(
              data.outcomes.find((slice) => slice.key === "accepted")?.share ?? 0,
            )}{" "}
            accepted
          </span>
        </>
      }
      chart={
        total === 0 ? (
          <EmptyState label="No quotes sent in this period." />
        ) : (
          <Donut
            slices={slices}
            centerValue={formatNumber(total)}
            centerLabel="Quotes"
            ariaLabel="Quote outcome breakdown"
          />
        )
      }
      table={
        <DataTable
          columns={[
            { key: "outcome", header: "Outcome" },
            { key: "count", header: "Quotes", align: "end" },
            { key: "share", header: "Share", align: "end" },
            { key: "value", header: "Value", align: "end" },
          ]}
          rows={data.outcomes.map((slice) => ({
            outcome: slice.label,
            count: formatNumber(slice.count),
            share: formatPercent(slice.share),
            value:
              slice.valueInCents === undefined
                ? "—"
                : formatMoney(slice.valueInCents, currency),
          }))}
        />
      }
    />
  );
}

export async function OverviewLiveCards(props: OverviewSectionProps) {
  const data = await props.dataPromise;
  const { receivables, currency } = data;

  return (
    <AnalyticsRow>
      <AnalyticsCard
        className={analyticsCol(6)}
        title="Needs your attention"
        description="Live counts across all time — the lists behind them are one click away."
        bodyClassName="gap-0"
      >
        <AttentionList items={data.attention} />
      </AnalyticsCard>

      <AnalyticsCard
        className={analyticsCol(6)}
        title="Receivables"
        description="Unpaid invoices right now — a live snapshot, not the selected range."
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href={getInvoicesListHref(props.businessSlug)}>
              Invoices
              <ArrowRight data-icon="inline-end" aria-hidden />
            </Link>
          </Button>
        }
        footer={
          <>
            <span>
              {formatNumber(receivables.outstandingCount)}{" "}
              {receivables.outstandingCount === 1 ? "invoice" : "invoices"} open
            </span>
            <span aria-hidden>·</span>
            <span>
              {formatNumber(receivables.overdueCount)}{" "}
              {receivables.overdueCount === 1 ? "invoice" : "invoices"} past due
            </span>
          </>
        }
      >
        <StatGrid columns={2}>
          <Stat
            label="Outstanding"
            value={formatMoney(receivables.outstandingInCents, currency)}
            caption="Awaiting payment"
            href={getInvoicesListHref(props.businessSlug)}
          />
          <Stat
            label="Overdue"
            value={formatMoney(receivables.overdueInCents, currency)}
            caption="Past the due date"
            href={getInvoicesListHref(props.businessSlug, { status: "overdue" })}
            valueClassName={
              receivables.overdueInCents > 0 ? "text-destructive-ink" : undefined
            }
          />
        </StatGrid>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="meta-label">By days past due</span>
          <AgingList
            buckets={data.arAging}
            currency={currency}
            emptyLabel="Nothing outstanding."
          />
        </div>
      </AnalyticsCard>
    </AnalyticsRow>
  );
}

export async function OverviewUsageCard(props: OverviewSectionProps) {
  const data = await props.dataPromise;
  if (data.usage.length === 0) return null;

  return (
    <AnalyticsCard
      title="Plan usage this month"
      description="Allowances reset at the start of each calendar month."
    >
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {data.usage.map((meter) => (
          <UsageMeter
            key={meter.key}
            meter={meter}
            action={
              meter.upgradeFeature ? (
                <FeatureGate
                  feature={meter.upgradeFeature}
                  plan={props.plan}
                  variant="action"
                  upgradeAction={props.upgradeAction}
                  description={meter.hint}
                >
                  <Button variant="outline" size="sm">
                    Unlock
                  </Button>
                </FeatureGate>
              ) : null
            }
          />
        ))}
      </div>
    </AnalyticsCard>
  );
}
