/**
 * First-response and timing-window queries shared by overview and performance.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { sql } from "drizzle-orm";

import { executeRows } from "@/lib/db/client";
import {
  activityLogs,
  inquiries,
  invoices,
  payments,
  quotes,
} from "@/lib/db/schema";
import type {
  AnalyticsAgingBucket,
  FirstResponseMetric,
} from "@/features/analytics/types";

import { num, numOrNull, toIso, todayStartUtc } from "./queries-shared";

export type TimingWindow = {
  avgFirstResponseHours: number | null;
  avgTimeToQuoteHours: number | null;
  avgTimeToViewHours: number | null;
  avgTimeToDecisionHours: number | null;
};

/**
 * The activity types that count as a reply to the customer.
 *
 * A response is the team getting back to the customer: a note, a status
 * change, a quote drafted or sent, or work marked complete. Bookkeeping
 * entries (archiving, deleting) are not replies.
 */
const FIRST_RESPONSE_ACTIVITY_TYPES = [
  "inquiry.note_added",
  "inquiry.status_changed",
  "inquiry.updated",
  "quote.created",
  "quote.sent",
  "quote.revised",
  "quote.work_completed",
];

/**
 * Time from an inquiry being submitted to the first team response, plus the
 * number of inquiries the measure is based on.
 *
 * Unanswered inquiries are counted, not dropped: averaging over the answered
 * ones alone makes the number look better as the service gets worse, so the
 * response rate is part of the measure.
 *
 * One query, so the Overview KPI strip can show first-response time without
 * paying for the full turnaround set.
 */
export async function getFirstResponseMetric(
  businessId: string,
  since: Date,
  until: Date,
): Promise<FirstResponseMetric> {
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();

  const rows = await executeRows<{
    hours: string | number | null;
    answered: string | number;
    total: string | number;
  }>(sql`
    select
      avg(extract(epoch from (response.first_response_at - ${inquiries.submittedAt})) / 3600) as hours,
      count(response.inquiry_id)::int as answered,
      count(*)::int as total
    from ${inquiries}
    left join (
      select ${activityLogs.inquiryId} as inquiry_id, min(${activityLogs.createdAt}) as first_response_at
      from ${activityLogs}
      where ${activityLogs.businessId} = ${businessId}
        and ${activityLogs.actorUserId} is not null
        and ${activityLogs.inquiryId} is not null
        and ${activityLogs.type} in ${FIRST_RESPONSE_ACTIVITY_TYPES.map((type) => sql`${type}`)}
        and ${activityLogs.createdAt} >= ${sinceIso}
      group by ${activityLogs.inquiryId}
    ) response on response.inquiry_id = ${inquiries.id}
    where ${inquiries.businessId} = ${businessId}
      and ${inquiries.deletedAt} is null
      and ${inquiries.submittedAt} >= ${sinceIso}
      and ${inquiries.submittedAt} < ${untilIso}
  `);

  return {
    hours: numOrNull(rows[0]?.hours),
    answered: num(rows[0]?.answered),
    total: num(rows[0]?.total),
  };
}

export async function getTimingForWindow(
  businessId: string,
  since: Date,
  until: Date,
): Promise<TimingWindow> {
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();

  const [responseRows, quoteRows, decisionRows] = await Promise.all([
    executeRows<{ hours: string | number | null }>(sql`
      select avg(extract(epoch from (response.first_response_at - ${inquiries.submittedAt})) / 3600) as hours
      from ${inquiries}
      inner join (
        select ${activityLogs.inquiryId} as inquiry_id, min(${activityLogs.createdAt}) as first_response_at
        from ${activityLogs}
        where ${activityLogs.businessId} = ${businessId}
          and ${activityLogs.actorUserId} is not null
          and ${activityLogs.inquiryId} is not null
          and ${activityLogs.type} in ${FIRST_RESPONSE_ACTIVITY_TYPES.map((type) => sql`${type}`)}
          and ${activityLogs.createdAt} >= ${sinceIso}
        group by ${activityLogs.inquiryId}
      ) response on response.inquiry_id = ${inquiries.id}
      where ${inquiries.businessId} = ${businessId}
        and ${inquiries.deletedAt} is null
        and ${inquiries.submittedAt} >= ${sinceIso}
        and ${inquiries.submittedAt} < ${untilIso}
    `),
    executeRows<{ hours: string | number | null }>(sql`
      select avg(extract(epoch from (quoted.first_quote_at - ${inquiries.submittedAt})) / 3600) as hours
      from ${inquiries}
      inner join (
        select ${quotes.inquiryId} as inquiry_id, min(${quotes.createdAt}) as first_quote_at
        from ${quotes}
        where ${quotes.businessId} = ${businessId}
          and ${quotes.deletedAt} is null
          and ${quotes.inquiryId} is not null
          and ${quotes.createdAt} >= ${sinceIso}
        group by ${quotes.inquiryId}
      ) quoted on quoted.inquiry_id = ${inquiries.id}
      where ${inquiries.businessId} = ${businessId}
        and ${inquiries.submittedAt} >= ${sinceIso}
        and ${inquiries.submittedAt} < ${untilIso}
    `),
    executeRows<{ view_hours: string | number | null; decision_hours: string | number | null }>(sql`
      select
        avg(extract(epoch from (${quotes.publicViewedAt} - ${quotes.sentAt})) / 3600)
          filter (where ${quotes.publicViewedAt} is not null) as view_hours,
        avg(extract(epoch from (${quotes.customerRespondedAt} - ${quotes.sentAt})) / 3600)
          filter (where ${quotes.customerRespondedAt} is not null) as decision_hours
      from ${quotes}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.sentAt} is not null
        and ${quotes.sentAt} >= ${sinceIso}
        and ${quotes.sentAt} < ${untilIso}
    `),
  ]);

  return {
    avgFirstResponseHours: numOrNull(responseRows[0]?.hours),
    avgTimeToQuoteHours: numOrNull(quoteRows[0]?.hours),
    avgTimeToViewHours: numOrNull(decisionRows[0]?.view_hours),
    avgTimeToDecisionHours: numOrNull(decisionRows[0]?.decision_hours),
  };
}

export async function getQuoteAging(
  businessId: string,
): Promise<AnalyticsAgingBucket[]> {
  const bucketOrder = ["0–7 days", "8–14 days", "15–30 days", "31+ days"];

  const rows = await executeRows<{
    bucket: string;
    count: string | number;
    value: string | number;
  }>(sql`
    select bucket, count(*)::int as count, coalesce(sum(total_in_cents), 0)::bigint as value
    from (
      select
        ${quotes.totalInCents} as total_in_cents,
        case
          when ${quotes.sentAt} > now() - interval '7 days' then '0–7 days'
          when ${quotes.sentAt} > now() - interval '14 days' then '8–14 days'
          when ${quotes.sentAt} > now() - interval '30 days' then '15–30 days'
          else '31+ days'
        end as bucket
      from ${quotes}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.status} = 'sent'
        and ${quotes.customerRespondedAt} is null
        and ${quotes.sentAt} is not null
    ) aged
    group by bucket
  `);

  const byBucket = new Map(rows.map((row) => [row.bucket, row]));
  return bucketOrder.map((label) => ({
    label,
    count: num(byBucket.get(label)?.count),
    valueInCents: num(byBucket.get(label)?.value),
  }));
}

export async function getArAging(businessId: string): Promise<AnalyticsAgingBucket[]> {
  const today = toIso(todayStartUtc());
  const bucketOrder = ["Current", "1–30 days", "31–60 days", "61–90 days", "90+ days"];

  const rows = await executeRows<{
    bucket: string;
    count: string | number;
    value: string | number;
  }>(sql`
    with balances as (
      select
        ${invoices.totalInCents} as total_in_cents,
        ${invoices.dueDate} as due_date,
        coalesce((
          select sum(${payments.amountInCents})
          from ${payments}
          where ${payments.invoiceId} = ${invoices.id}
            and ${payments.businessId} = ${invoices.businessId}
            and ${payments.voidedAt} is null
        ), 0) as paid
      from ${invoices}
      where ${invoices.businessId} = ${businessId}
        and ${invoices.deletedAt} is null
        and ${invoices.status} not in ('draft', 'voided')
    )
    select
      case
        when due_date >= ${today}::date then 'Current'
        when due_date >= ${today}::date - 30 then '1–30 days'
        when due_date >= ${today}::date - 60 then '31–60 days'
        when due_date >= ${today}::date - 90 then '61–90 days'
        else '90+ days'
      end as bucket,
      count(*)::int as count,
      coalesce(sum(total_in_cents - paid), 0)::bigint as value
    from balances
    where paid < total_in_cents
    group by 1
  `);

  const byBucket = new Map(rows.map((row) => [row.bucket, row]));
  return bucketOrder.map((label) => ({
    label,
    count: num(byBucket.get(label)?.count),
    valueInCents: num(byBucket.get(label)?.value),
  }));
}
