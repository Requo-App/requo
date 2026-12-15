/**
 * Performance acquisition rows: traffic referrers and campaigns.
 *
 * Extracted from `queries-performance.ts`, which composes these rows
 * into the performance payload.
 */
import "server-only";

import { sql } from "drizzle-orm";

import { executeRows } from "@/lib/db/client";
import {
  analyticsEvents,
} from "@/lib/db/schema";
import type {
  AnalyticsRankedItem,
} from "@/features/analytics/types";

import { num, rankedItem } from "./queries-shared";

export async function getReferrerSources(
  businessId: string,
  since: Date,
  until: Date,
): Promise<AnalyticsRankedItem[]> {
  const rows = await executeRows<{ label: string; count: string | number }>(sql`
    select
      case
        when ${analyticsEvents.metadata} ->> 'referrer' is null
          or ${analyticsEvents.metadata} ->> 'referrer' = ''
          or ${analyticsEvents.metadata} ->> 'referrer' = 'direct'
        then 'Direct'
        else ${analyticsEvents.metadata} ->> 'referrer'
      end as label,
      count(*)::int as count
    from ${analyticsEvents}
    where ${analyticsEvents.businessId} = ${businessId}
      and ${analyticsEvents.eventType} = 'inquiry_form_viewed'
      and ${analyticsEvents.occurredAt} >= ${since.toISOString()}
      and ${analyticsEvents.occurredAt} < ${until.toISOString()}
    group by 1
    order by count(*) desc
    limit 8
  `);

  const total = rows.reduce((sum, row) => sum + num(row.count), 0);
  return rows.map((row) => rankedItem(row.label, num(row.count), total));
}

export async function getCampaignRows(
  businessId: string,
  since: Date,
  until: Date,
): Promise<AnalyticsRankedItem[]> {
  const rows = await executeRows<{
    source: string;
    campaign: string;
    count: string | number;
  }>(sql`
    select
      ${analyticsEvents.metadata} ->> 'utmSource' as source,
      coalesce(nullif(${analyticsEvents.metadata} ->> 'utmCampaign', ''), '(none)') as campaign,
      count(*)::int as count
    from ${analyticsEvents}
    where ${analyticsEvents.businessId} = ${businessId}
      and ${analyticsEvents.eventType} = 'inquiry_form_viewed'
      and ${analyticsEvents.metadata} ->> 'utmSource' is not null
      and ${analyticsEvents.metadata} ->> 'utmSource' <> ''
      and ${analyticsEvents.occurredAt} >= ${since.toISOString()}
      and ${analyticsEvents.occurredAt} < ${until.toISOString()}
    group by 1, 2
    order by count(*) desc
    limit 8
  `);

  const total = rows.reduce((sum, row) => sum + num(row.count), 0);
  return rows.map((row) =>
    rankedItem(`${row.source} · ${row.campaign}`, num(row.count), total),
  );
}
