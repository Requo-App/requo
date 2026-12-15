/** Overview attention items: stale inquiries/quotes/follow-ups needing action. */
/**
 * Overview tab: attention items, receivables, usage meters, and the composed overview payload.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { sql } from "drizzle-orm";

import { executeRows } from "@/lib/db/client";
import {
  followUps,
  inquiries,
  quotes,
} from "@/lib/db/schema";
import {
  getBusinessFollowUpsPath,
  getBusinessInquiriesPath,
  getBusinessQuotesPath,
} from "@/features/businesses/routes";
import type {
  AnalyticsAttentionItem,
} from "@/features/analytics/types";

import { num, toIso, todayStartUtc, addUtcDays } from "./queries-shared";

export async function getOverviewAttention(
  businessId: string,
  businessSlug: string,
): Promise<{ attention: AnalyticsAttentionItem[]; followUpsPending: number; followUpsOverdue: number }> {
  const today = todayStartUtc();
  const todayIso = toIso(today);
  const soonIso = toIso(addUtcDays(today, 7));
  const staleCutoff = new Date(Date.now() - 48 * 3_600_000);
  const pendingCutoff = new Date(Date.now() - 7 * 86_400_000);

  const [unviewedRows, staleRows, expiringRows, pendingRows, followUpRows] =
    await Promise.all([
      executeRows<{ value: string | number }>(sql`
        select count(*)::int as value
        from ${inquiries}
        where ${inquiries.businessId} = ${businessId}
          and ${inquiries.deletedAt} is null
          and ${inquiries.archivedAt} is null
          and ${inquiries.firstViewedAt} is null
      `),
      executeRows<{ value: string | number }>(sql`
        select count(*)::int as value
        from ${inquiries}
        where ${inquiries.businessId} = ${businessId}
          and ${inquiries.deletedAt} is null
          and ${inquiries.archivedAt} is null
          and ${inquiries.status} in ('new', 'waiting')
          and ${inquiries.firstViewedAt} is not null
          and ${inquiries.submittedAt} < ${staleCutoff.toISOString()}
      `),
      executeRows<{ value: string | number }>(sql`
        select count(*)::int as value
        from ${quotes}
        where ${quotes.businessId} = ${businessId}
          and ${quotes.deletedAt} is null
          and ${quotes.status} = 'sent'
          and ${quotes.customerRespondedAt} is null
          and ${quotes.validUntil} >= ${todayIso}
          and ${quotes.validUntil} < ${soonIso}
      `),
      executeRows<{ value: string | number }>(sql`
        select count(*)::int as value
        from ${quotes}
        where ${quotes.businessId} = ${businessId}
          and ${quotes.deletedAt} is null
          and ${quotes.status} = 'sent'
          and ${quotes.customerRespondedAt} is null
          and ${quotes.sentAt} is not null
          and ${quotes.sentAt} < ${pendingCutoff.toISOString()}
      `),
      executeRows<{ pending: string | number; overdue: string | number }>(sql`
        select
          count(*) filter (where ${followUps.status} = 'pending')::int as pending,
          count(*) filter (
            where ${followUps.status} = 'pending' and ${followUps.dueAt} < now()
          )::int as overdue
        from ${followUps}
        where ${followUps.businessId} = ${businessId}
          and ${followUps.deletedAt} is null
      `),
    ]);

  const followUpsPending = num(followUpRows[0]?.pending);
  const followUpsOverdue = num(followUpRows[0]?.overdue);

  const attention: AnalyticsAttentionItem[] = [
    {
      key: "unviewed-inquiries",
      label: "Unviewed inquiries",
      description: "No one has opened these yet.",
      count: num(unviewedRows[0]?.value),
      href: getBusinessInquiriesPath(businessSlug),
      tone: "warning",
      icon: "inquiry",
    },
    {
      key: "stale-inquiries",
      label: "Stale inquiries",
      description: "Viewed but still sitting for more than 2 days.",
      count: num(staleRows[0]?.value),
      href: `${getBusinessInquiriesPath(businessSlug)}?status=waiting`,
      tone: "warning",
      icon: "inquiry",
    },
    {
      key: "quotes-expiring",
      label: "Quotes expiring this week",
      description: "Sent quotes whose validity ends within 7 days.",
      count: num(expiringRows[0]?.value),
      href: `${getBusinessQuotesPath(businessSlug)}?status=sent`,
      tone: "info",
      icon: "quote",
    },
    {
      key: "quotes-awaiting-decision",
      label: "Quotes awaiting a decision",
      description: "Sent more than 7 days ago and still unanswered.",
      count: num(pendingRows[0]?.value),
      href: `${getBusinessQuotesPath(businessSlug)}?status=sent`,
      tone: "warning",
      icon: "quote",
    },
    {
      key: "overdue-follow-ups",
      label: "Overdue follow-ups",
      description: "Past their due date and still pending.",
      count: followUpsOverdue,
      href: `${getBusinessFollowUpsPath(businessSlug)}?view=list&due=overdue`,
      tone: "negative",
      icon: "follow-up",
    },
  ];

  return { attention, followUpsPending, followUpsOverdue };
}
