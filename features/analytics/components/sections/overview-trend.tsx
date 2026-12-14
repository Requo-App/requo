/** Overview trend cards and funnel card. */

import {
  formatMoney,
  formatNumber,
  formatPercent,
} from "@/features/analytics/format";

import { AnalyticsChartCard } from "../primitives/analytics-chart-card";
import {
  AnalyticsRow,
  analyticsCol,
} from "../primitives/analytics-section";
import { AnalyticsTabbedCard } from "../primitives/analytics-tabbed-card";
import { DataTable } from "../primitives/data-table";
import { Funnel } from "../primitives/funnel";
import { RevenueChart } from "../charts/revenue-chart";
import { TrendChart } from "../charts/trend-chart";
import type { OverviewSectionProps } from "./overview";
import { hasWindowActivity } from "./overview-guard";

export async function OverviewTrendCards(props: OverviewSectionProps) {
  const data = await props.dataPromise;
  if (!hasWindowActivity(data) || data.series.length < 2) return null;

  const compare = data.prior !== null;
  const { currency } = data;

  const pipelineTable = (
    <DataTable
      columns={[
        { key: "bucket", header: "Period" },
        { key: "inquiries", header: "Inquiries", align: "end" },
        { key: "quotesSent", header: "Quotes sent", align: "end" },
        { key: "accepted", header: "Accepted", align: "end" },
      ]}
      rows={data.series.map((point) => ({
        bucket: point.label,
        inquiries: formatNumber(point.inquiries),
        quotesSent: formatNumber(point.quotesSent),
        accepted: formatNumber(point.quotesAccepted),
      }))}
    />
  );

  const trafficTable = (
    <DataTable
      columns={[
        { key: "bucket", header: "Period" },
        { key: "formViews", header: "Form views", align: "end" },
        { key: "visitors", header: "Visitors", align: "end" },
        { key: "inquiries", header: "Inquiries", align: "end" },
      ]}
      rows={data.series.map((point) => ({
        bucket: point.label,
        formViews: formatNumber(point.formViews),
        visitors: formatNumber(point.visitors),
        inquiries: formatNumber(point.inquiries),
      }))}
    />
  );

  const revenueTable = (
    <DataTable
      columns={[
        { key: "bucket", header: "Period" },
        { key: "revenue", header: "Revenue won", align: "end" },
        { key: "accepted", header: "Accepted", align: "end" },
        { key: "avgDeal", header: "Avg deal", align: "end" },
      ]}
      rows={data.series.map((point) => ({
        bucket: point.label,
        revenue: formatMoney(point.revenueInCents, currency),
        accepted: formatNumber(point.quotesAccepted),
        avgDeal:
          point.quotesAccepted > 0
            ? formatMoney(
                Math.round(point.revenueInCents / point.quotesAccepted),
                currency,
              )
            : "—",
      }))}
    />
  );

  return (
    <AnalyticsRow>
      <AnalyticsTabbedCard
        className={analyticsCol(6)}
        title="Activity"
        description={
          compare
            ? "Inquiries, quotes sent, and accepted quotes per bucket — the dashed line repeats the previous period."
            : "Inquiries, quotes sent, and accepted quotes per bucket."
        }
        info="Bucketed from the selected date range. The previous period repeats the same buckets one window earlier."
        tabs={[
          {
            id: "pipeline",
            label: "Pipeline",
            chart: (
              <TrendChart
                points={data.series}
                showCompare={compare}
                currency={currency}
                ariaLabel={`Pipeline activity for ${props.window.label}`}
                series={[
                  {
                    key: "inquiries",
                    label: "Inquiries",
                    color: "var(--chart-series-1)",
                    priorKey: "priorInquiries",
                    format: "number",
                  },
                  {
                    key: "quotesSent",
                    label: "Quotes sent",
                    color: "var(--chart-series-2)",
                    priorKey: "priorQuotesSent",
                    format: "number",
                  },
                  {
                    key: "quotesAccepted",
                    label: "Accepted",
                    color: "var(--chart-series-3)",
                    format: "number",
                  },
                ]}
              />
            ),
            table: pipelineTable,
          },
          {
            id: "traffic",
            label: "Traffic",
            chart: (
              <TrendChart
                points={data.series}
                showCompare={compare}
                currency={currency}
                ariaLabel={`Traffic activity for ${props.window.label}`}
                series={[
                  {
                    key: "formViews",
                    label: "Form views",
                    color: "var(--chart-series-1)",
                    format: "number",
                  },
                  {
                    key: "visitors",
                    label: "Visitors",
                    color: "var(--chart-series-2)",
                    priorKey: "priorVisitors",
                    format: "number",
                  },
                  {
                    key: "inquiries",
                    label: "Inquiries",
                    color: "var(--chart-series-3)",
                    format: "number",
                  },
                ]}
              />
            ),
            table: trafficTable,
          },
        ]}
      />

      <AnalyticsChartCard
        className={analyticsCol(6)}
        title="Revenue trend"
        description="Won value per bucket, with the average accepted deal as a line."
        info="Bars are the value of quotes accepted in each bucket. The line is the average size of those quotes."
        chart={
          <RevenueChart
            points={data.series}
            currency={currency}
            ariaLabel={`Revenue won for ${props.window.label}`}
          />
        }
        table={revenueTable}
      />
    </AnalyticsRow>
  );
}

export async function OverviewFunnelCard(props: OverviewSectionProps) {
  const data = await props.dataPromise;
  if (!hasWindowActivity(data)) return null;

  const first = data.funnel[0]?.count ?? 0;

  return (
    <AnalyticsChartCard
      className={analyticsCol(6)}
      title="Visitors to customers"
      description="Visitors → inquiries → quotes sent → accepted, across the selected period."
      info="Each bar is sized against the first stage. The muted line under a stage is the conversion from the stage before it."
      chart={
        <Funnel
          steps={data.funnel}
          ariaLabel={`Acquisition funnel for ${props.window.label}`}
        />
      }
      table={
        <DataTable
          columns={[
            { key: "step", header: "Stage" },
            { key: "count", header: "Count", align: "end" },
            { key: "share", header: "Of visitors", align: "end" },
          ]}
          rows={data.funnel.map((step) => ({
            step: step.label,
            count: formatNumber(step.count),
            share: first > 0 ? formatPercent(step.count / first) : "—",
          }))}
        />
      }
    />
  );
}
