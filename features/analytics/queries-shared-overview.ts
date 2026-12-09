/** Analytics overview period-row aggregation. */
import "server-only";

import { sql } from "drizzle-orm";

import { executeRows } from "@/lib/db/client";
import {
  analyticsEvents,
  inquiries,
  invoices,
  payments,
  quotes,
} from "@/lib/db/schema";
import type {
  OverviewPeriod,
} from "@/features/analytics/types";
import { num, rate, toIso } from "./queries-shared";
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
