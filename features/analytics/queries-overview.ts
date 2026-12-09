/**
 * Overview tab: attention items, receivables, usage meters, and the composed overview payload.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, gte, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import {
  getBusinessAnalyticsCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import { db, executeRows } from "@/lib/db/client";
import {
  agentSessions,
  followUps,
  inquiries,
  invoices,
  payments,
  quotes,
} from "@/lib/db/schema";
import type { PlanTier } from "@/lib/plans/plans";
import { getUsageLimit } from "@/lib/plans/usage-limits";
import {
  getActiveAutoFollowUpCount,
  getMonthlyAutoFollowUpSendCount,
  getMonthlyRequoDocumentSendCount,
} from "@/lib/plans/usage";
import { getMonthlyUsageSummary } from "@/lib/ai/usage-limiter";
import {
  type AnalyticsWindow,
} from "@/features/analytics/lib/window";
import {
  getBusinessFollowUpsPath,
  getBusinessInquiriesPath,
  getBusinessQuotesPath,
} from "@/features/businesses/routes";
import type {
  AnalyticsAttentionItem,
  AnalyticsFunnelStep,
  AnalyticsOutcomeSlice,
  AnalyticsUsageMeter,
  OverviewData,
  OverviewPeriod,
  OverviewReceivables,
} from "@/features/analytics/types";

import { rate, buildSeries, getOverviewPeriodRows, windowCacheSuffix, num, toIso, todayStartUtc, addUtcDays } from "./queries-shared";
import { getAnalyticsBusinessMetaUncached } from "./queries-meta";
import { getFirstResponseMetric, getArAging } from "./queries-timing";

function emptyOverviewPeriod(): OverviewPeriod {
  return {
    visitors: 0,
    formViews: 0,
    inquiries: 0,
    inquiriesWithQuote: 0,
    quotesSent: 0,
    quotesViewed: 0,
    quotesResponded: 0,
    quotesAccepted: 0,
    quotesRejected: 0,
    quotesExpired: 0,
    winRate: 0,
    acceptanceRate: 0,
    revenueWonInCents: 0,
    quotesWon: 0,
    quotedValueInCents: 0,
    collectedInCents: 0,
    invoicedInCents: 0,
    acceptedValueInCents: 0,
    rejectedValueInCents: 0,
    expiredValueInCents: 0,
  };
}

type ReceivablesSnapshot = OverviewReceivables;

async function getReceivablesSnapshot(
  businessId: string,
): Promise<ReceivablesSnapshot> {
  const today = toIso(todayStartUtc());

  const [row] = await executeRows<{
    outstanding: string | number;
    outstanding_count: string | number;
    overdue: string | number;
    overdue_count: string | number;
  }>(sql`
    with balances as (
      select
        ${invoices.id} as id,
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
      coalesce(sum(total_in_cents - paid), 0)::bigint as outstanding,
      count(*)::int as outstanding_count,
      coalesce(sum(total_in_cents - paid) filter (where due_date < ${today}), 0)::bigint as overdue,
      count(*) filter (where due_date < ${today})::int as overdue_count
    from balances
    where paid < total_in_cents
  `);

  return {
    outstandingInCents: num(row?.outstanding),
    outstandingCount: num(row?.outstanding_count),
    overdueInCents: num(row?.overdue),
    overdueCount: num(row?.overdue_count),
  };
}

async function getOverviewAttention(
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

async function getOverviewUsageMeters(
  businessId: string,
  plan: PlanTier,
): Promise<AnalyticsUsageMeter[]> {
  const [ai, quoteEmails, autoFollowUpActive, autoFollowUpEmails, agentSessionCount] =
    await Promise.all([
      getMonthlyUsageSummary(businessId, plan),
      getMonthlyRequoDocumentSendCount(businessId),
      getActiveAutoFollowUpCount(businessId),
      getMonthlyAutoFollowUpSendCount(businessId),
      db
        .select({ value: sql<number>`count(*)` })
        .from(agentSessions)
        .where(
          and(
            eq(agentSessions.businessId, businessId),
            gte(
              agentSessions.createdAt,
              new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)),
            ),
          ),
        ),
    ]);

  const quoteEmailLimit = getUsageLimit(plan, "requoDocumentEmailsPerMonth");
  const activeLimit = getUsageLimit(plan, "activeAutoFollowUpsPerBusiness");
  const agentLimit = getUsageLimit(plan, "agentSessionsPerMonth");

  const meters: AnalyticsUsageMeter[] = [
    {
      key: "ai-drafts",
      label: "AI quote drafts",
      used: ai.used,
      limit: ai.limit,
      unit: "credits",
      hint: "Weighted credits used this month.",
      href: null,
      upgradeFeature: null,
    },
    {
      key: "quote-emails",
      label: "Requo email sends",
      used: quoteEmails,
      limit: quoteEmailLimit,
      unit: "sends",
      hint: "Quote and invoice emails sent through Requo this month.",
      href: null,
      upgradeFeature: null,
    },
    {
      key: "auto-follow-ups",
      label: "Active auto follow-ups",
      used: autoFollowUpActive,
      limit: activeLimit,
      unit: "sequences",
      hint:
        autoFollowUpEmails > 0
          ? `${autoFollowUpEmails} automatic emails sent this month.`
          : "Sequences that send follow-up emails for you.",
      href: null,
      upgradeFeature: activeLimit === 0 ? "autoFollowUps" : null,
    },
  ];

  if (agentLimit !== 0) {
    meters.push({
      key: "agent-sessions",
      label: "Agent sessions",
      used: num(agentSessionCount[0]?.value),
      limit: agentLimit,
      unit: "sessions",
      hint: "Public chat sessions handled by your Agent this month.",
      href: null,
      upgradeFeature: agentLimit === 0 ? "agent" : null,
    });
  }

  return meters;
}

async function computeOverviewData(
  businessId: string,
  businessSlug: string,
  window: AnalyticsWindow,
): Promise<OverviewData> {
  const meta = await getAnalyticsBusinessMetaUncached(businessId);

  const [
    current,
    prior,
    series,
    receivables,
    arAging,
    attention,
    usage,
    firstResponse,
    priorFirstResponse,
  ] = await Promise.all([
    getOverviewPeriodRows(businessId, window.since, window.until),
    window.comparison
      ? getOverviewPeriodRows(businessId, window.comparison.since, window.comparison.until)
      : Promise.resolve(null),
    buildSeries(businessId, window),
    getReceivablesSnapshot(businessId),
    getArAging(businessId),
    getOverviewAttention(businessId, businessSlug),
    getOverviewUsageMeters(businessId, meta.plan),
    getFirstResponseMetric(businessId, window.since, window.until),
    window.comparison
      ? getFirstResponseMetric(
          businessId,
          window.comparison.since,
          window.comparison.until,
        )
      : Promise.resolve(null),
  ]);

  const period = prior ?? emptyOverviewPeriod();

  const funnel: AnalyticsFunnelStep[] = [
    {
      key: "visitors",
      label: "Visitors",
      count: current.visitors,
      href: null,
    },
    {
      key: "inquiries",
      label: "Inquiries",
      count: current.inquiries,
      href: getBusinessInquiriesPath(businessSlug),
    },
    {
      key: "quotes-sent",
      label: "Quotes sent",
      count: current.quotesSent,
      href: `${getBusinessQuotesPath(businessSlug)}?status=sent`,
    },
    {
      key: "won",
      label: "Won",
      count: current.quotesAccepted,
      href: `${getBusinessQuotesPath(businessSlug)}?status=accepted`,
    },
  ];

  const openQuotes = Math.max(
    current.quotesSent - current.quotesAccepted - current.quotesRejected - current.quotesExpired,
    0,
  );
  const outcomeTotal =
    current.quotesAccepted + current.quotesRejected + current.quotesExpired + openQuotes;
  const outcomes: AnalyticsOutcomeSlice[] = [
    {
      key: "accepted",
      label: "Accepted",
      count: current.quotesAccepted,
      share: rate(current.quotesAccepted, outcomeTotal),
      valueInCents: current.acceptedValueInCents,
    },
    {
      key: "open",
      label: "Awaiting decision",
      count: openQuotes,
      share: rate(openQuotes, outcomeTotal),
    },
    {
      key: "rejected",
      label: "Rejected",
      count: current.quotesRejected,
      share: rate(current.quotesRejected, outcomeTotal),
      valueInCents: current.rejectedValueInCents,
    },
    {
      key: "expired",
      label: "Expired",
      count: current.quotesExpired,
      share: rate(current.quotesExpired, outcomeTotal),
      valueInCents: current.expiredValueInCents,
    },
  ];

  return {
    currency: meta.currency,
    current,
    prior: window.comparison ? period : null,
    firstResponse,
    priorFirstResponse,
    series,
    funnel,
    outcomes,
    receivables,
    arAging,
    attention: attention.attention,
    usage,
    hasAnyActivity:
      current.inquiries > 0 ||
      current.invoicedInCents > 0 ||
      current.quotesSent > 0 ||
      current.visitors > 0 ||
      receivables.outstandingCount > 0 ||
      attention.followUpsPending > 0,
  };
}

export async function getOverviewData({
  businessId,
  businessSlug,
  window,
}: {
  businessId: string;
  businessSlug: string;
  window: AnalyticsWindow;
}): Promise<OverviewData> {
  const suffix = windowCacheSuffix(window);

  if (window.preset === "custom") {
    return withCircuitBreaker(`analytics:overview:${businessId}:${suffix}`, () =>
      computeOverviewData(businessId, businessSlug, window),
    );
  }

  return withCircuitBreaker(`analytics:overview:${businessId}:${suffix}`, () =>
    getOverviewDataCached(businessId, businessSlug, window),
  );
}

async function getOverviewDataCached(
  businessId: string,
  businessSlug: string,
  window: AnalyticsWindow,
): Promise<OverviewData> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(
    ...getBusinessAnalyticsCacheTags(businessId, `overview:${windowCacheSuffix(window)}`),
  );

  return computeOverviewData(businessId, businessSlug, window);
}
