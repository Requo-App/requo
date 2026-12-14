/**
 * Performance revenue rows: collections, payment mix, repeat business, top customers.
 *
 * Extracted from `queries-performance.ts`, which composes these rows
 * into the performance payload.
 */
import "server-only";

import { sql } from "drizzle-orm";

import { executeRows } from "@/lib/db/client";
import {
  inquiries,
  invoices,
  payments,
  quotes,
} from "@/lib/db/schema";
import {
  getBusinessQuotesPath,
} from "@/features/businesses/routes";
import type {
  AnalyticsRankedItem,
  PerformanceData,
} from "@/features/analytics/types";

import { num, numOrNull, rate, toIso, rankedItem } from "./queries-shared";

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  bank_transfer: "Bank transfer",
  gcash: "GCash",
  maya: "Maya",
  check: "Check",
  other: "Other",
};

export async function getCollectionsData(
  businessId: string,
  since: Date,
  until: Date,
): Promise<PerformanceData["collections"]> {
  const sinceDate = toIso(since);
  const untilDate = toIso(until);

  const [[paymentRows], [partialRows]] = await Promise.all([
    executeRows<{
      average_days: string | number | null;
      average_days_late: string | number | null;
      on_time: string | number;
      late: string | number;
    }>(sql`
      select
        avg((${payments.paymentDate} - ${invoices.sentAt}::date)) as average_days,
        avg((${payments.paymentDate} - ${invoices.dueDate})) filter (
          where ${payments.paymentDate} > ${invoices.dueDate}
        ) as average_days_late,
        count(*) filter (where ${payments.paymentDate} <= ${invoices.dueDate})::int as on_time,
        count(*) filter (where ${payments.paymentDate} > ${invoices.dueDate})::int as late
      from ${payments}
      inner join ${invoices}
        on ${invoices.id} = ${payments.invoiceId}
        and ${invoices.businessId} = ${payments.businessId}
      where ${payments.businessId} = ${businessId}
        and ${payments.voidedAt} is null
        and ${invoices.sentAt} is not null
        and ${payments.paymentDate} >= ${sinceDate}
        and ${payments.paymentDate} < ${untilDate}
    `),
    executeRows<{ count: string | number }>(sql`
      with balances as (
        select
          ${invoices.totalInCents} as total_in_cents,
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
      select count(*)::int as count
      from balances
      where paid > 0 and paid < total_in_cents
    `),
  ]);

  return {
    averageDaysToPay: numOrNull(paymentRows?.average_days),
    averageDaysLate: numOrNull(paymentRows?.average_days_late),
    onTimeCount: num(paymentRows?.on_time),
    lateCount: num(paymentRows?.late),
    partialCount: num(partialRows?.count),
  };
}

export async function getPaymentMix(
  businessId: string,
  since: Date,
  until: Date,
): Promise<AnalyticsRankedItem[]> {
  const rows = await executeRows<{
    method: string;
    count: string | number;
    value: string | number;
  }>(sql`
    select
      ${payments.method} as method,
      count(*)::int as count,
      coalesce(sum(${payments.amountInCents}), 0)::bigint as value
    from ${payments}
    where ${payments.businessId} = ${businessId}
      and ${payments.voidedAt} is null
      and ${payments.paymentDate} >= ${toIso(since)}
      and ${payments.paymentDate} < ${toIso(until)}
    group by ${payments.method}
    order by count(*) desc
  `);

  const total = rows.reduce((sum, row) => sum + num(row.count), 0);
  return rows.map((row) =>
    rankedItem(
      PAYMENT_METHOD_LABELS[row.method] ?? row.method,
      num(row.count),
      total,
    ),
  );
}

export async function getRepeatBusiness(
  businessId: string,
  since: Date,
  until: Date,
): Promise<PerformanceData["repeat"]> {
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();

  const [inquiryRows, quoteRows, revenueRows] = await Promise.all([
    executeRows<{ total: string | number; returning_count: string | number }>(sql`
      select
        count(*)::int as total,
        count(*) filter (where is_returning)::int as returning_count
      from (
        select
          ${inquiries.customerEmail} is not null and exists (
            select 1 from ${inquiries} prior
            where prior.business_id = ${businessId}
              and prior.deleted_at is null
              and lower(prior.customer_email) = lower(${inquiries.customerEmail})
              and prior.submitted_at < ${sinceIso}
          ) as is_returning
        from ${inquiries}
        where ${inquiries.businessId} = ${businessId}
          and ${inquiries.deletedAt} is null
          and ${inquiries.submittedAt} >= ${sinceIso}
          and ${inquiries.submittedAt} < ${untilIso}
      ) cohort
    `),
    executeRows<{
      is_returning: boolean;
      sent: string | number;
      accepted: string | number;
      decided: string | number;
    }>(sql`
      select
        is_returning,
        count(*)::int as sent,
        count(*) filter (where status = 'accepted')::int as accepted,
        count(*) filter (where status in ('accepted', 'rejected', 'expired'))::int as decided
      from (
        select
          ${quotes.status} as status,
          ${inquiries.customerEmail} is not null and exists (
            select 1 from ${inquiries} prior
            where prior.business_id = ${businessId}
              and prior.deleted_at is null
              and lower(prior.customer_email) = lower(${inquiries.customerEmail})
              and prior.submitted_at < ${sinceIso}
          ) as is_returning
        from ${quotes}
        inner join ${inquiries}
          on ${inquiries.id} = ${quotes.inquiryId}
          and ${inquiries.businessId} = ${quotes.businessId}
        where ${quotes.businessId} = ${businessId}
          and ${quotes.deletedAt} is null
          and ${quotes.sentAt} is not null
          and ${quotes.sentAt} >= ${sinceIso}
          and ${quotes.sentAt} < ${untilIso}
      ) cohort
      group by is_returning
    `),
    executeRows<{
      returning_value: string | number;
      total_value: string | number;
    }>(sql`
      select
        coalesce(sum(total_in_cents) filter (where is_returning), 0)::bigint as returning_value,
        coalesce(sum(total_in_cents), 0)::bigint as total_value
      from (
        select
          ${quotes.totalInCents} as total_in_cents,
          ${inquiries.customerEmail} is not null and exists (
            select 1 from ${inquiries} prior
            where prior.business_id = ${businessId}
              and prior.deleted_at is null
              and lower(prior.customer_email) = lower(${inquiries.customerEmail})
              and prior.submitted_at < ${sinceIso}
          ) as is_returning
        from ${quotes}
        inner join ${inquiries}
          on ${inquiries.id} = ${quotes.inquiryId}
          and ${inquiries.businessId} = ${quotes.businessId}
        where ${quotes.businessId} = ${businessId}
          and ${quotes.deletedAt} is null
          and ${quotes.status} = 'accepted'
          and ${quotes.acceptedAt} >= ${sinceIso}
          and ${quotes.acceptedAt} < ${untilIso}
      ) cohort
    `),
  ]);

  const returningQuotes = quoteRows.find((row) => row.is_returning);
  const newQuotes = quoteRows.find((row) => !row.is_returning);
  const totalInquiries = num(inquiryRows[0]?.total);
  const returningInquiries = num(inquiryRows[0]?.returning_count);

  return {
    newInquiries: totalInquiries - returningInquiries,
    returningInquiries,
    newWinRate: rate(num(newQuotes?.accepted), num(newQuotes?.decided)),
    returningWinRate: rate(
      num(returningQuotes?.accepted),
      num(returningQuotes?.decided),
    ),
    returningRevenueInCents: num(revenueRows[0]?.returning_value),
    revenueInCents: num(revenueRows[0]?.total_value),
  };
}

export async function getTopCustomers(
  businessId: string,
  businessSlug: string,
  since: Date,
  until: Date,
): Promise<AnalyticsRankedItem[]> {
  const rows = await executeRows<{
    name: string;
    email: string | null;
    count: string | number;
    value: string | number;
  }>(sql`
    select
      ${quotes.customerName} as name,
      ${quotes.customerEmail} as email,
      count(*)::int as count,
      coalesce(sum(${quotes.totalInCents}), 0)::bigint as value
    from ${quotes}
    where ${quotes.businessId} = ${businessId}
      and ${quotes.deletedAt} is null
      and ${quotes.status} = 'accepted'
      and ${quotes.acceptedAt} >= ${since.toISOString()}
      and ${quotes.acceptedAt} < ${until.toISOString()}
    group by ${quotes.customerName}, ${quotes.customerEmail}
    order by value desc
    limit 5
  `);

  // The row ranks by won value (cents) and reports the quote count beside it;
  // the value is never shown as a bare number, so it is carried as cents and
  // formatted by the shared currency formatter at the edge.
  const total = rows.reduce((sum, row) => sum + num(row.value), 0);
  return rows.map((row) => {
    const valueInCents = num(row.value);
    return {
      label: row.name,
      count: num(row.count),
      detail: row.email ?? undefined,
      valueInCents,
      share: rate(valueInCents, total),
      href: `${getBusinessQuotesPath(businessSlug)}?status=accepted`,
    };
  });
}
