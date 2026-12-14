/**
 * Performance service rows: per-service inquiry/quote/revenue breakdown.
 *
 * Extracted from `queries-performance.ts`, which composes these rows
 * into the performance payload.
 */
import "server-only";

import { sql } from "drizzle-orm";

import { executeRows } from "@/lib/db/client";
import {
  analyticsEvents,
  services,
  inquiries,
  quotes,
} from "@/lib/db/schema";
import type {
  ServicePerformanceRow,
} from "@/features/analytics/types";

import { num, rate } from "./queries-shared";

export async function getServiceRows(
  businessId: string,
  businessSlug: string,
  since: Date,
  until: Date,
): Promise<ServicePerformanceRow[]> {
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();

  const rows = await executeRows<{
    form_slug: string;
    name: string;
    views: string | number;
    visitors: string | number;
    inquiries: string | number;
    sent: string | number;
    accepted: string | number;
    accepted_value: string | number;
  }>(sql`
    with deduped_views as (
      select
        ${analyticsEvents.serviceId} as form_id,
        ${analyticsEvents.visitorHash} as visitor_hash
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
    ),
    view_stats as (
      select form_id, count(*)::int as views, count(distinct visitor_hash)::int as visitors
      from deduped_views
      group by form_id
    ),
    inquiry_stats as (
      select ${inquiries.serviceId} as form_id, count(*)::int as inquiries
      from ${inquiries}
      where ${inquiries.businessId} = ${businessId}
        and ${inquiries.deletedAt} is null
        and ${inquiries.submittedAt} >= ${sinceIso}
        and ${inquiries.submittedAt} < ${untilIso}
      group by ${inquiries.serviceId}
    ),
    quote_stats as (
      select
        ${inquiries.serviceId} as form_id,
        count(*)::int as sent,
        count(*) filter (where ${quotes.status} = 'accepted')::int as accepted,
        coalesce(
          sum(${quotes.totalInCents}) filter (where ${quotes.status} = 'accepted'),
          0
        )::bigint as accepted_value
      from ${quotes}
      inner join ${inquiries}
        on ${inquiries.id} = ${quotes.inquiryId}
        and ${inquiries.businessId} = ${quotes.businessId}
      where ${quotes.businessId} = ${businessId}
        and ${quotes.deletedAt} is null
        and ${quotes.sentAt} is not null
        and ${quotes.sentAt} >= ${sinceIso}
        and ${quotes.sentAt} < ${untilIso}
      group by ${inquiries.serviceId}
    )
    select
      ${services.slug} as form_slug,
      ${services.name} as name,
      coalesce(view_stats.views, 0)::int as views,
      coalesce(view_stats.visitors, 0)::int as visitors,
      coalesce(inquiry_stats.inquiries, 0)::int as inquiries,
      coalesce(quote_stats.sent, 0)::int as sent,
      coalesce(quote_stats.accepted, 0)::int as accepted,
      coalesce(quote_stats.accepted_value, 0)::bigint as accepted_value
    from ${services}
    left join view_stats on view_stats.form_id = ${services.id}
    left join inquiry_stats on inquiry_stats.form_id = ${services.id}
    left join quote_stats on quote_stats.form_id = ${services.id}
    where ${services.businessId} = ${businessId}
    order by
      coalesce(inquiry_stats.inquiries, 0) desc,
      coalesce(view_stats.visitors, 0) desc,
      ${services.name} asc
    limit 12
  `);

  return rows.map((row) => {
    const visitors = num(row.visitors);
    const inquiriesCount = num(row.inquiries);
    const sent = num(row.sent);
    const accepted = num(row.accepted);
    const acceptedValue = num(row.accepted_value);

    return {
      serviceSlug: row.form_slug,
      name: row.name,
      views: num(row.views),
      visitors,
      inquiries: inquiriesCount,
      conversionRate: rate(inquiriesCount, visitors),
      quotesSent: sent,
      accepted,
      winRate: rate(accepted, sent),
      acceptedValueInCents: acceptedValue,
      avgAcceptedValueInCents: accepted > 0 ? Math.round(acceptedValue / accepted) : 0,
    };
  });
}
