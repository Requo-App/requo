/**
 * Shared analytics query primitives: tiny numeric/date helpers, rollup daily series loading, overview period rows, benchmark/size-tier lookups.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, asc, eq, gte, isNotNull, isNull, lt, sql } from "drizzle-orm";

import { db, executeRows } from "@/lib/db/client";
import {
  analyticsBenchmarks,
  analyticsDailyRollups,
  analyticsEvents,
  inquiries,
  invoices,
  payments,
  quotes,
} from "@/lib/db/schema";
import {
  buildAnalyticsBuckets,
  formatBucketLabel,
  type AnalyticsWindow,
} from "@/features/analytics/lib/window";
import { formatDayLabel, formatMonthLabel } from "@/features/analytics/format";
import type {
  AnalyticsBenchmarkRow,
  AnalyticsRankedItem,
  AnalyticsSeriesPoint,
  OverviewPeriod,
} from "@/features/analytics/types";

export function num(value: unknown): number {
  if (value === null || value === undefined) return 0;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function numOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 10) / 10 : null;
}

export function rate(numerator: number, denominator: number): number {
  return denominator > 0 ? numerator / denominator : 0;
}

export function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function todayStartUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function addUtcDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

/**
 * Cache-key suffix for a resolved window. Presets are stable for the whole
 * UTC day; custom ranges never reach a cached function.
 */
export function windowCacheSuffix(window: AnalyticsWindow): string {
  return [
    window.preset,
    window.bucket,
    toIso(window.since),
    toIso(window.until),
    window.comparison ? "cmp" : "nocmp",
  ].join(":");
}

type DailyMetricRow = {
  date: string;
  formViews: number;
  uniqueVisitors: number;
  inquirySubmissions: number;
  quotesSent: number;
  quotesAccepted: number;
  quotesRejected: number;
  revenueCents: number;
};

function emptyDailyRow(date: string): DailyMetricRow {
  return {
    date,
    formViews: 0,
    uniqueVisitors: 0,
    inquirySubmissions: 0,
    quotesSent: 0,
    quotesAccepted: 0,
    quotesRejected: 0,
    revenueCents: 0,
  };
}

async function loadRollupDailies(
  businessId: string,
  sinceIso: string,
  untilIso: string,
): Promise<Map<string, DailyMetricRow>> {
  const rows = await db
    .select({
      date: analyticsDailyRollups.date,
      formViews: analyticsDailyRollups.formViews,
      uniqueVisitors: analyticsDailyRollups.uniqueVisitors,
      inquirySubmissions: analyticsDailyRollups.inquirySubmissions,
      quotesSent: analyticsDailyRollups.quotesSent,
      quotesAccepted: analyticsDailyRollups.quotesAccepted,
      quotesRejected: analyticsDailyRollups.quotesRejected,
      revenueCents: analyticsDailyRollups.revenueCents,
    })
    .from(analyticsDailyRollups)
    .where(
      and(
        eq(analyticsDailyRollups.businessId, businessId),
        gte(analyticsDailyRollups.date, sinceIso),
        lt(analyticsDailyRollups.date, untilIso),
      ),
    )
    .orderBy(asc(analyticsDailyRollups.date));

  const map = new Map<string, DailyMetricRow>();
  for (const row of rows) {
    map.set(row.date, {
      date: row.date,
      formViews: row.formViews,
      uniqueVisitors: row.uniqueVisitors,
      inquirySubmissions: row.inquirySubmissions,
      quotesSent: row.quotesSent,
      quotesAccepted: row.quotesAccepted,
      quotesRejected: row.quotesRejected,
      revenueCents: row.revenueCents,
    });
  }
  return map;
}

/**
 * Today's counters straight from the source tables. Rollups only cover
 * complete past days, so the current (partial) day is always read live.
 */
async function loadLiveDayDaily(
  businessId: string,
  dayStart: Date,
): Promise<DailyMetricRow> {
  const dayStartIso = dayStart.toISOString();
  const row: DailyMetricRow = emptyDailyRow(toIso(dayStart));

  const [viewRows, inquiryRows, quoteRows, acceptedRows, revenueRows] =
    await Promise.all([
      executeRows<{ form_views: string | number; unique_visitors: string | number }>(sql`
        select
          count(*)::int as form_views,
          count(distinct visitor_hash)::int as unique_visitors
        from (
          select ${analyticsEvents.visitorHash} as visitor_hash
          from ${analyticsEvents}
          where ${analyticsEvents.businessId} = ${businessId}
            and ${analyticsEvents.eventType} = 'inquiry_form_viewed'
            and ${analyticsEvents.serviceId} is not null
            and ${analyticsEvents.occurredAt} >= ${dayStartIso}
          group by
            ${analyticsEvents.serviceId},
            ${analyticsEvents.visitorHash},
            date_trunc('second', ${analyticsEvents.occurredAt})
        ) deduped
      `),
      db
        .select({ value: sql<number>`count(*)` })
        .from(inquiries)
        .where(
          and(
            eq(inquiries.businessId, businessId),
            isNull(inquiries.deletedAt),
            gte(inquiries.submittedAt, dayStart),
          ),
        ),
      db
        .select({
          sent: sql<number>`count(*)`,
          rejected: sql<number>`count(*) filter (where ${quotes.status} = 'rejected')`,
        })
        .from(quotes)
        .where(
          and(
            eq(quotes.businessId, businessId),
            isNull(quotes.deletedAt),
            isNotNull(quotes.sentAt),
            gte(quotes.sentAt, dayStart),
          ),
        ),
      db
        .select({ value: sql<number>`count(*)` })
        .from(quotes)
        .where(
          and(
            eq(quotes.businessId, businessId),
            isNull(quotes.deletedAt),
            gte(quotes.acceptedAt, dayStart),
          ),
        ),
      db
        .select({ value: sql<number>`coalesce(sum(${quotes.totalInCents}), 0)` })
        .from(quotes)
        .where(
          and(
            eq(quotes.businessId, businessId),
            isNull(quotes.deletedAt),
            gte(quotes.acceptedAt, dayStart),
          ),
        ),
    ]);

  row.formViews = num(viewRows[0]?.form_views);
  row.uniqueVisitors = num(viewRows[0]?.unique_visitors);
  row.inquirySubmissions = num(inquiryRows[0]?.value);
  row.quotesSent = num(quoteRows[0]?.sent);
  row.quotesRejected = num(quoteRows[0]?.rejected);
  row.quotesAccepted = num(acceptedRows[0]?.value);
  row.revenueCents = num(revenueRows[0]?.value);
  return row;
}

/**
 * Live per-day metrics for the days the rollup has not covered.
 *
 * `analytics_daily_rollups` only covers the days the nightly rollup job has
 * processed. Anything the job has not reached yet — a business seeded with
 * history, a window that predates the job, a fresh install — would read as a
 * flat zero series. This query mirrors the rollup's definitions and is used
 * to fill the days the rollup is missing, so the trend chart always shows the
 * activity that actually happened.
 *
 * Every metric joins onto one date spine, so a day always lands on exactly
 * one row with all of its numbers. Chaining `full outer join`s instead split
 * a day without a form view across several rows, and the reader kept only
 * the last of them.
 *
 * `dates` is the ascending list of `YYYY-MM-DD` days to read.
 */
async function loadLiveDailies(
  businessId: string,
  dates: string[],
): Promise<Map<string, DailyMetricRow>> {
  if (dates.length === 0) return new Map();

  // One comma-joined parameter, split back into the day list in Postgres.
  const dateList = dates.join(",");
  // The scan is bounded to the requested span; the spine keeps the exact
  // days so a sparse list does not pull in the days between them.
  const rangeStart = `${dates[0]!}T00:00:00.000Z`;
  const rangeEnd = `${toIso(addUtcDays(new Date(`${dates[dates.length - 1]!}T00:00:00Z`), 1))}T00:00:00.000Z`;

  const rows = await executeRows<{
    date: string;
    form_views: string | number;
    unique_visitors: string | number;
    inquiry_submissions: string | number;
    quotes_sent: string | number;
    quotes_accepted: string | number;
    quotes_rejected: string | number;
    revenue_cents: string | number;
  }>(sql`
    with dates as (
      select unnest(string_to_array(${dateList}, ',')) as date
    ),
    view_days as (
      select
        to_char(deduped.occurred_at::date, 'YYYY-MM-DD') as date,
        count(*)::int as form_views,
        count(distinct deduped.visitor_hash)::int as unique_visitors
      from (
        select
          date_trunc('second', ${analyticsEvents.occurredAt} at time zone 'UTC') as occurred_at,
          ${analyticsEvents.visitorHash} as visitor_hash
        from ${analyticsEvents}
        where ${analyticsEvents.businessId} = ${businessId}
          and ${analyticsEvents.eventType} = 'inquiry_form_viewed'
          and ${analyticsEvents.serviceId} is not null
          and ${analyticsEvents.occurredAt} >= ${rangeStart}
          and ${analyticsEvents.occurredAt} < ${rangeEnd}
        group by 1, 2
      ) deduped
      group by 1
    ),
    inquiry_days as (
      select
        to_char((${inquiries.submittedAt} at time zone 'UTC')::date, 'YYYY-MM-DD') as date,
        count(*)::int as inquiry_submissions
      from ${inquiries}
      where ${inquiries.businessId} = ${businessId}
        and ${inquiries.deletedAt} is null
        and ${inquiries.submittedAt} >= ${rangeStart}
        and ${inquiries.submittedAt} < ${rangeEnd}
      group by 1
    ),
    sent_days as (
      select
        to_char((${quotes.sentAt} at time zone 'UTC')::date, 'YYYY-MM-DD') as date,
        count(*)::int as quotes_sent
      from ${quotes}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.sentAt} is not null
        and ${quotes.sentAt} >= ${rangeStart}
        and ${quotes.sentAt} < ${rangeEnd}
      group by 1
    ),
    accepted_days as (
      select
        to_char((${quotes.acceptedAt} at time zone 'UTC')::date, 'YYYY-MM-DD') as date,
        count(*)::int as quotes_accepted,
        coalesce(sum(${quotes.totalInCents}), 0)::bigint as revenue_cents
      from ${quotes}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.status} = 'accepted'
        and ${quotes.acceptedAt} >= ${rangeStart}
        and ${quotes.acceptedAt} < ${rangeEnd}
      group by 1
    ),
    rejected_days as (
      select
        to_char((${quotes.customerRespondedAt} at time zone 'UTC')::date, 'YYYY-MM-DD') as date,
        count(*)::int as quotes_rejected
      from ${quotes}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.status} = 'rejected'
        and ${quotes.customerRespondedAt} is not null
        and ${quotes.customerRespondedAt} >= ${rangeStart}
        and ${quotes.customerRespondedAt} < ${rangeEnd}
      group by 1
    )
    select
      d.date,
      coalesce(v.form_views, 0)::int as form_views,
      coalesce(v.unique_visitors, 0)::int as unique_visitors,
      coalesce(i.inquiry_submissions, 0)::int as inquiry_submissions,
      coalesce(s.quotes_sent, 0)::int as quotes_sent,
      coalesce(a.quotes_accepted, 0)::int as quotes_accepted,
      coalesce(r.quotes_rejected, 0)::int as quotes_rejected,
      coalesce(a.revenue_cents, 0)::bigint as revenue_cents
    from dates d
    left join view_days v on v.date = d.date
    left join inquiry_days i on i.date = d.date
    left join sent_days s on s.date = d.date
    left join accepted_days a on a.date = d.date
    left join rejected_days r on r.date = d.date
    order by d.date
  `);

  const map = new Map<string, DailyMetricRow>();
  for (const row of rows) {
    if (!row.date) continue;
    map.set(row.date, {
      date: row.date,
      formViews: num(row.form_views),
      uniqueVisitors: num(row.unique_visitors),
      inquirySubmissions: num(row.inquiry_submissions),
      quotesSent: num(row.quotes_sent),
      quotesAccepted: num(row.quotes_accepted),
      quotesRejected: num(row.quotes_rejected),
      revenueCents: num(row.revenue_cents),
    });
  }
  return map;
}

/**
 * Fills the days the rollup has not processed with live source-table numbers.
 *
 * The rollup stays the fast path; this only runs when the window contains
 * days the job never covered. Only those days are read — the rollup's own
 * numbers are left alone.
 */
async function fillMissingRollupDays(
  businessId: string,
  since: Date,
  until: Date,
  dailies: Map<string, DailyMetricRow>,
): Promise<void> {
  const todayIso = toIso(todayStartUtc());
  const sinceIso = toIso(since);
  const untilIso = toIso(until);

  // Only completed days are expected to have a rollup row; today is always
  // read live.
  const lastCompleted = todayIso < untilIso ? todayIso : untilIso;

  // The rollup writes a row for every business on every day it has processed,
  // so a missing row means the job never reached that day.
  const missing: string[] = [];
  for (
    let cursor = sinceIso;
    cursor < lastCompleted;
    cursor = toIso(addUtcDays(new Date(`${cursor}T00:00:00Z`), 1))
  ) {
    if (!dailies.has(cursor)) missing.push(cursor);
  }

  if (missing.length === 0) return;

  const live = await loadLiveDailies(businessId, missing);
  for (const [date, row] of live) {
    if (!dailies.has(date)) {
      dailies.set(date, row);
    }
  }
}

function sumDailies(
  buckets: ReturnType<typeof buildAnalyticsBuckets>,
  dailies: Map<string, DailyMetricRow>,
): DailyMetricRow[] {
  return buckets.map((bucket) => {
    const startIso = toIso(bucket.start);
    const endIso = toIso(bucket.end);
    const sum = emptyDailyRow(bucket.key);

    for (const daily of dailies.values()) {
      if (daily.date >= startIso && daily.date < endIso) {
        sum.formViews += daily.formViews;
        sum.uniqueVisitors += daily.uniqueVisitors;
        sum.inquirySubmissions += daily.inquirySubmissions;
        sum.quotesSent += daily.quotesSent;
        sum.quotesAccepted += daily.quotesAccepted;
        sum.quotesRejected += daily.quotesRejected;
        sum.revenueCents += daily.revenueCents;
      }
    }

    return sum;
  });
}

export async function buildSeries(
  businessId: string,
  window: AnalyticsWindow,
): Promise<AnalyticsSeriesPoint[]> {
  const currentBuckets = buildAnalyticsBuckets(window);
  const currentDailies = await loadRollupDailies(
    businessId,
    toIso(window.since),
    toIso(window.until),
  );
  await fillMissingRollupDays(
    businessId,
    window.since,
    window.until,
    currentDailies,
  );

  const today = todayStartUtc();
  const todayIso = toIso(today);
  if (todayIso >= toIso(window.since) && todayIso < toIso(window.until)) {
    currentDailies.set(todayIso, await loadLiveDayDaily(businessId, today));
  }

  const currentSums = sumDailies(currentBuckets, currentDailies);

  let priorSums: DailyMetricRow[] | null = null;
  if (window.comparison) {
    const priorWindow = {
      since: window.comparison.since,
      until: window.comparison.until,
      bucket: window.bucket,
    };
    const priorBuckets = buildAnalyticsBuckets(priorWindow);
    const priorDailies = await loadRollupDailies(
      businessId,
      toIso(priorWindow.since),
      toIso(priorWindow.until),
    );
    await fillMissingRollupDays(
      businessId,
      priorWindow.since,
      priorWindow.until,
      priorDailies,
    );
    priorSums = sumDailies(priorBuckets, priorDailies);
  }

  return currentBuckets.map((bucket, index) => {
    const current = currentSums[index] ?? emptyDailyRow(bucket.key);
    const prior = priorSums?.[index] ?? null;

    return {
      key: bucket.key,
      label: formatBucketLabel(bucket.key, window.bucket, {
        day: formatDayLabel,
        month: formatMonthLabel,
      }),
      visitors: current.uniqueVisitors,
      formViews: current.formViews,
      inquiries: current.inquirySubmissions,
      quotesSent: current.quotesSent,
      quotesAccepted: current.quotesAccepted,
      quotesRejected: current.quotesRejected,
      revenueInCents: current.revenueCents,
      priorVisitors: prior ? prior.uniqueVisitors : null,
      priorInquiries: prior ? prior.inquirySubmissions : null,
      priorQuotesSent: prior ? prior.quotesSent : null,
      priorRevenueInCents: prior ? prior.revenueCents : null,
    };
  });
}

export async function getOverviewPeriodRows(
  businessId: string,
  since: Date,
  until: Date,
): Promise<OverviewPeriod> {
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();
  const sinceDate = toIso(since);
  const untilDate = toIso(until);

  const [views, inquiryRows, quoteRows, acceptedRows, collectedRows, invoicedRows] =
    await Promise.all([
      executeRows<{ form_views: string | number; visitors: string | number }>(sql`
        select
          count(*)::int as form_views,
          count(distinct visitor_hash)::int as visitors
        from (
          select ${analyticsEvents.visitorHash} as visitor_hash
          from ${analyticsEvents}
          where ${analyticsEvents.businessId} = ${businessId}
            and ${analyticsEvents.eventType} = 'inquiry_form_viewed'
            and ${analyticsEvents.serviceId} is not null
            and ${analyticsEvents.occurredAt} >= ${sinceIso}
            and ${analyticsEvents.occurredAt} < ${untilIso}
          group by
            ${analyticsEvents.serviceId},
            ${analyticsEvents.visitorHash},
            date_trunc('second', ${analyticsEvents.occurredAt})
        ) deduped
      `),
      executeRows<{ inquiries: string | number; with_quote: string | number }>(sql`
        select
          count(*)::int as inquiries,
          count(*) filter (where exists (
            select 1 from ${quotes}
            where ${quotes.inquiryId} = ${inquiries.id}
              and ${quotes.deletedAt} is null
              and ${quotes.sentAt} is not null
          ))::int as with_quote
        from ${inquiries}
        where ${inquiries.businessId} = ${businessId}
          and ${inquiries.deletedAt} is null
          and ${inquiries.submittedAt} >= ${sinceIso}
          and ${inquiries.submittedAt} < ${untilIso}
      `),
      executeRows<{
        sent: string | number;
        viewed: string | number;
        responded: string | number;
        accepted: string | number;
        rejected: string | number;
        expired: string | number;
        quoted_value: string | number;
        accepted_value: string | number;
        rejected_value: string | number;
        expired_value: string | number;
      }>(sql`
        select
          count(*)::int as sent,
          count(*) filter (where ${quotes.publicViewedAt} is not null)::int as viewed,
          count(*) filter (where ${quotes.customerRespondedAt} is not null)::int as responded,
          count(*) filter (where ${quotes.status} = 'accepted')::int as accepted,
          count(*) filter (where ${quotes.status} = 'rejected')::int as rejected,
          count(*) filter (where ${quotes.status} = 'expired')::int as expired,
          coalesce(sum(${quotes.totalInCents}), 0)::bigint as quoted_value,
          coalesce(sum(${quotes.totalInCents}) filter (where ${quotes.status} = 'accepted'), 0)::bigint as accepted_value,
          coalesce(sum(${quotes.totalInCents}) filter (where ${quotes.status} = 'rejected'), 0)::bigint as rejected_value,
          coalesce(sum(${quotes.totalInCents}) filter (where ${quotes.status} = 'expired'), 0)::bigint as expired_value
        from ${quotes}
        where ${quotes.businessId} = ${businessId}
          and ${quotes.deletedAt} is null
          and ${quotes.sentAt} is not null
          and ${quotes.sentAt} >= ${sinceIso}
          and ${quotes.sentAt} < ${untilIso}
      `),
      executeRows<{ accepted: string | number; value: string | number }>(sql`
        select
          count(*)::int as accepted,
          coalesce(sum(${quotes.totalInCents}), 0)::bigint as value
        from ${quotes}
        where ${quotes.businessId} = ${businessId}
          and ${quotes.deletedAt} is null
          and ${quotes.status} = 'accepted'
          and ${quotes.acceptedAt} >= ${sinceIso}
          and ${quotes.acceptedAt} < ${untilIso}
      `),
      executeRows<{ collected: string | number }>(sql`
        select coalesce(sum(${payments.amountInCents}), 0)::bigint as collected
        from ${payments}
        where ${payments.businessId} = ${businessId}
          and ${payments.voidedAt} is null
          and ${payments.paymentDate} >= ${sinceDate}
          and ${payments.paymentDate} < ${untilDate}
      `),
      executeRows<{ invoiced: string | number }>(sql`
        select coalesce(sum(${invoices.totalInCents}), 0)::bigint as invoiced
        from ${invoices}
        where ${invoices.businessId} = ${businessId}
          and ${invoices.deletedAt} is null
          and ${invoices.status} not in ('draft', 'voided')
          and ${invoices.issueDate} >= ${sinceDate}
          and ${invoices.issueDate} < ${untilDate}
      `),
    ]);

  const sent = num(quoteRows[0]?.sent);
  const accepted = num(quoteRows[0]?.accepted);
  const rejected = num(quoteRows[0]?.rejected);
  const expired = num(quoteRows[0]?.expired);

  return {
    visitors: num(views[0]?.visitors),
    formViews: num(views[0]?.form_views),
    inquiries: num(inquiryRows[0]?.inquiries),
    inquiriesWithQuote: num(inquiryRows[0]?.with_quote),
    quotesSent: sent,
    quotesViewed: num(quoteRows[0]?.viewed),
    quotesResponded: num(quoteRows[0]?.responded),
    quotesAccepted: accepted,
    quotesRejected: rejected,
    quotesExpired: expired,
    winRate: rate(accepted, accepted + rejected + expired),
    acceptanceRate: rate(accepted, sent),
    revenueWonInCents: num(acceptedRows[0]?.value),
    /** Quotes accepted in the period — the same population as the revenue. */
    quotesWon: num(acceptedRows[0]?.accepted),
    quotedValueInCents: num(quoteRows[0]?.quoted_value),
    collectedInCents: num(collectedRows[0]?.collected),
    invoicedInCents: num(invoicedRows[0]?.invoiced),
    acceptedValueInCents: num(quoteRows[0]?.accepted_value),
    rejectedValueInCents: num(quoteRows[0]?.rejected_value),
    expiredValueInCents: num(quoteRows[0]?.expired_value),
  };
}

export function rankedItem(
  label: string,
  count: number,
  total: number,
  options: { detail?: string; href?: string | null } = {},
): AnalyticsRankedItem {
  return {
    label,
    count,
    detail: options.detail,
    share: rate(count, total),
    href: options.href ?? null,
  };
}

export async function getBenchmarkRows({
  industryCategory,
  sizeTier,
  own,
}: {
  industryCategory: string | null;
  sizeTier: string | null;
  own: {
    formConversionRate: number | null;
    quoteAcceptanceRate: number | null;
    avgResponseHours: number | null;
  };
}): Promise<AnalyticsBenchmarkRow[]> {
  if (!industryCategory) return [];

  const rows = await db
    .select({
      metricKey: analyticsBenchmarks.metricKey,
      sizeTier: analyticsBenchmarks.sizeTier,
      medianValue: analyticsBenchmarks.medianValue,
      businessCount: analyticsBenchmarks.businessCount,
    })
    .from(analyticsBenchmarks)
    .where(eq(analyticsBenchmarks.industryCategory, industryCategory));

  const definitions: Array<{
    key: string;
    label: string;
    yours: number | null;
    format: "percent" | "hours";
    lowerIsBetter: boolean;
  }> = [
    {
      key: "formConversionRate",
      label: "Quotes sent per inquiry",
      yours: own.formConversionRate,
      format: "percent",
      lowerIsBetter: false,
    },
    {
      key: "quoteAcceptanceRate",
      label: "Quote acceptance rate",
      yours: own.quoteAcceptanceRate,
      format: "percent",
      lowerIsBetter: false,
    },
    {
      key: "avgResponseHours",
      label: "Time to quote",
      yours: own.avgResponseHours,
      format: "hours",
      lowerIsBetter: true,
    },
  ];

  return definitions.flatMap((definition) => {
    const matches = rows.filter((row) => row.metricKey === definition.key);
    if (matches.length === 0) return [];

    const preferred =
      (sizeTier
        ? matches.find((row) => row.sizeTier === sizeTier)
        : undefined) ??
      matches.reduce((best, row) =>
        row.businessCount > best.businessCount ? row : best,
      );

    return [
      {
        key: definition.key,
        label: definition.label,
        yours: definition.yours,
        median: preferred.medianValue,
        businessCount: preferred.businessCount,
        format: definition.format,
        lowerIsBetter: definition.lowerIsBetter,
      },
    ];
  });
}

export async function getSizeTierForBusiness(businessId: string): Promise<string> {
  const monthStart = new Date(Date.now() - 30 * 86_400_000);
  const [row] = await db
    .select({ value: sql<number>`count(*)` })
    .from(inquiries)
    .where(
      and(
        eq(inquiries.businessId, businessId),
        isNull(inquiries.deletedAt),
        gte(inquiries.submittedAt, monthStart),
      ),
    );

  const monthlyInquiries = num(row?.value);
  if (monthlyInquiries < 50) return "small";
  if (monthlyInquiries <= 200) return "medium";
  return "large";
}
