/** Analytics daily-series loaders: rollup dailies and live-day synthesis. */
/** Analytics daily-series loading: rollup dailies, live-day synthesis, and series assembly. */
import "server-only";

import { and, asc, eq, gte, isNotNull, isNull, lt, sql } from "drizzle-orm";

import { db, executeRows } from "@/lib/db/client";
import {
  analyticsDailyRollups,
  analyticsEvents,
  inquiries,
  quotes,
} from "@/lib/db/schema";
import { addUtcDays, num, toIso } from "./queries-shared";

export type DailyMetricRow = {
  date: string;
  formViews: number;
  uniqueVisitors: number;
  inquirySubmissions: number;
  quotesSent: number;
  quotesAccepted: number;
  quotesRejected: number;
  revenueCents: number;
};

export function emptyDailyRow(date: string): DailyMetricRow {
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

export async function loadRollupDailies(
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
export async function loadLiveDayDaily(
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
export async function loadLiveDailies(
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
