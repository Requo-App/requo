/**
 * Performance tab inline SQL reads extracted from the composer:
 * expiring quotes, discounts, quote/invoice values, and win-rate rows.
 */
import "server-only";

import { sql } from "drizzle-orm";

import { executeRows } from "@/lib/db/client";
import {
  services,
  inquiries,
  invoices,
  quotes,
} from "@/lib/db/schema";
import {
  type AnalyticsWindow,
} from "@/features/analytics/lib/window";

import { toIso, todayStartUtc, addUtcDays } from "./queries-shared";

export async function getExpiringQuoteRows(businessId: string) {
  return executeRows<{ count: string | number; value: string | number }>(sql`
      select count(*)::int as count, coalesce(sum(${quotes.totalInCents}), 0)::bigint as value
      from ${quotes}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.status} = 'sent'
        and ${quotes.customerRespondedAt} is null
        and ${quotes.validUntil} >= ${toIso(todayStartUtc())}
        and ${quotes.validUntil} < ${toIso(addUtcDays(todayStartUtc(), 7))}
    `);
}

export async function getQuoteDiscountRows(businessId: string, window: AnalyticsWindow) {
  return executeRows<{
      quoted: string | number;
      discounted: string | number;
      discount: string | number;
      subtotal: string | number;
    }>(sql`
      select
        count(*)::int as quoted,
        count(*) filter (where ${quotes.discountInCents} > 0)::int as discounted,
        coalesce(sum(${quotes.discountInCents}), 0)::bigint as discount,
        coalesce(sum(${quotes.subtotalInCents}), 0)::bigint as subtotal
      from ${quotes}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.sentAt} is not null
        and ${quotes.sentAt} >= ${window.since.toISOString()}
        and ${quotes.sentAt} < ${window.until.toISOString()}
    `);
}

export async function getQuoteValueRows(businessId: string, window: AnalyticsWindow) {
  return executeRows<{
      rejected: string | number;
      expired: string | number;
      avg_accepted: string | number;
    }>(sql`
      select
        coalesce(sum(${quotes.totalInCents}) filter (where ${quotes.status} = 'rejected'), 0)::bigint as rejected,
        coalesce(sum(${quotes.totalInCents}) filter (where ${quotes.status} = 'expired'), 0)::bigint as expired,
        coalesce((
          select avg(accepted.total_in_cents)
          from ${quotes} accepted
          where accepted.business_id = ${businessId}
            and accepted.deleted_at is null
            and accepted.status = 'accepted'
            and accepted.accepted_at >= ${window.since.toISOString()}
            and accepted.accepted_at < ${window.until.toISOString()}
        ), 0)::bigint as avg_accepted
      from ${quotes}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.sentAt} is not null
        and ${quotes.sentAt} >= ${window.since.toISOString()}
        and ${quotes.sentAt} < ${window.until.toISOString()}
    `);
}

export async function getInvoiceValueRows(businessId: string, window: AnalyticsWindow) {
  return executeRows<{
      invoiced: string | number;
      tax: string | number;
      average: string | number;
    }>(sql`
      select
        coalesce(sum(${invoices.totalInCents}), 0)::bigint as invoiced,
        coalesce(sum(${invoices.taxInCents}), 0)::bigint as tax,
        coalesce(avg(${invoices.totalInCents}), 0)::bigint as average
      from ${invoices}
      where ${invoices.businessId} = ${businessId}
        and ${invoices.deletedAt} is null
        and ${invoices.status} not in ('draft', 'voided')
        and ${invoices.issueDate} >= ${toIso(window.since)}
        and ${invoices.issueDate} < ${toIso(window.until)}
    `);
}

export async function getWinRateServiceRows(businessId: string, window: AnalyticsWindow) {
  return executeRows<{
      label: string;
      sent: string | number;
      accepted: string | number;
      decided: string | number;
    }>(sql`
      select
        ${services.name} as label,
        count(*)::int as sent,
        count(*) filter (where ${quotes.status} = 'accepted')::int as accepted,
        count(*) filter (where ${quotes.status} in ('accepted', 'rejected', 'expired'))::int as decided
      from ${quotes}
      inner join ${inquiries}
        on ${inquiries.id} = ${quotes.inquiryId}
        and ${inquiries.businessId} = ${quotes.businessId}
      inner join ${services}
        on ${services.id} = ${inquiries.serviceId}
        and ${services.businessId} = ${quotes.businessId}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.sentAt} is not null
        and ${quotes.sentAt} >= ${window.since.toISOString()}
        and ${quotes.sentAt} < ${window.until.toISOString()}
      group by ${services.name}
      having count(*) filter (where ${quotes.status} in ('accepted', 'rejected', 'expired')) > 0
      order by decided desc
      limit 6
    `);
}

export async function getWinRateSourceRows(businessId: string, window: AnalyticsWindow) {
  return executeRows<{
      label: string;
      sent: string | number;
      accepted: string | number;
      decided: string | number;
    }>(sql`
      select
        coalesce(nullif(${inquiries.source}, ''), 'Unknown') as label,
        count(*)::int as sent,
        count(*) filter (where ${quotes.status} = 'accepted')::int as accepted,
        count(*) filter (where ${quotes.status} in ('accepted', 'rejected', 'expired'))::int as decided
      from ${quotes}
      inner join ${inquiries}
        on ${inquiries.id} = ${quotes.inquiryId}
        and ${inquiries.businessId} = ${quotes.businessId}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.sentAt} is not null
        and ${quotes.sentAt} >= ${window.since.toISOString()}
        and ${quotes.sentAt} < ${window.until.toISOString()}
      group by 1
      having count(*) filter (where ${quotes.status} in ('accepted', 'rejected', 'expired')) > 0
      order by decided desc
      limit 6
    `);
}
