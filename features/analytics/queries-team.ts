/**
 * Team tab: member rows, inquiry views, quote activity, workload, SLA, cohorts, benchmarks, activity series.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import {
  getBusinessAnalyticsCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import { db, executeRows } from "@/lib/db/client";
import {
  activityLogs,
  businessMembers,
  followUps,
  inquiries,
  quotes,
  user,
} from "@/lib/db/schema";
import type { PlanTier } from "@/lib/plans/plans";
import {
  type AnalyticsWindow,
} from "@/features/analytics/lib/window";
import { formatMonthLabel } from "@/features/analytics/format";
import type {
  AnalyticsCohortRow,
  AnalyticsRankedItem,
  TeamData,
  TeamMemberRole,
  TeamMemberRow,
} from "@/features/analytics/types";

import { num, numOrNull, rate, toIso, rankedItem, getBenchmarkRows, getSizeTierForBusiness, windowCacheSuffix } from "./queries-shared";
import { getAnalyticsBusinessMetaUncached } from "./queries-meta";

const RESPONSE_SLA_HOURS = 24;

const TEAM_MONTH_COUNT = 6;

type MonthBucket = { key: string; label: string; start: Date };

function recentMonthBuckets(count: number, now = new Date()): MonthBucket[] {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const buckets: MonthBucket[] = [];

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const monthStart = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - offset, 1),
    );
    buckets.push({
      key: toIso(monthStart).slice(0, 7),
      label: formatMonthLabel(monthStart),
      start: monthStart,
    });
  }

  return buckets;
}

async function getTeamMemberRows(businessId: string): Promise<TeamMemberRow[]> {
  const rows = await db
    .select({
      userId: businessMembers.userId,
      name: user.name,
      email: user.email,
      role: businessMembers.role,
    })
    .from(businessMembers)
    .innerJoin(user, eq(user.id, businessMembers.userId))
    .where(eq(businessMembers.businessId, businessId));

  return rows
    .map((row) => ({
      userId: row.userId,
      name: row.name || row.email,
      email: row.email,
      role: row.role as TeamMemberRole,
      inquiriesViewed: 0,
      quotesSent: 0,
      valueWonInCents: 0,
      followUpsCompleted: 0,
      winRate: null,
      averageResponseHours: null,
      slaBreaches: 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function getTeamInquiryViews(
  businessId: string,
  since: Date,
  until: Date,
): Promise<
  Array<{
    userId: string;
    viewed: number;
    averageHours: number | null;
    breaches: number;
  }>
> {
  const rows = await executeRows<{
    user_id: string;
    viewed: string | number;
    avg_hours: string | number | null;
    breaches: string | number;
  }>(sql`
    select
      ${inquiries.firstViewedBy} as user_id,
      count(*)::int as viewed,
      avg(extract(epoch from (${inquiries.firstViewedAt} - ${inquiries.submittedAt})) / 3600)
        as avg_hours,
      count(*) filter (
        where ${inquiries.firstViewedAt} > ${inquiries.submittedAt} + interval '24 hours'
      )::int as breaches
    from ${inquiries}
    where ${inquiries.businessId} = ${businessId}
      and ${inquiries.deletedAt} is null
      and ${inquiries.firstViewedBy} is not null
      and ${inquiries.firstViewedAt} >= ${since.toISOString()}
      and ${inquiries.firstViewedAt} < ${until.toISOString()}
    group by ${inquiries.firstViewedBy}
  `);

  return rows.map((row) => ({
    userId: row.user_id,
    viewed: num(row.viewed),
    averageHours: numOrNull(row.avg_hours),
    breaches: num(row.breaches),
  }));
}

async function getTeamQuoteActivity(
  businessId: string,
  since: Date,
  until: Date,
): Promise<
  Array<{
    userId: string;
    sent: number;
    accepted: number;
    decided: number;
    valueWonInCents: number;
  }>
> {
  const rows = await executeRows<{
    user_id: string;
    sent: string | number;
    accepted: string | number;
    decided: string | number;
    value: string | number;
  }>(sql`
    with attributed as (
      select
        ${activityLogs.quoteId} as quote_id,
        (array_agg(
          ${activityLogs.actorUserId}
          order by ${activityLogs.createdAt} asc, ${activityLogs.id} asc
        ))[1] as user_id
      from ${activityLogs}
      where ${activityLogs.businessId} = ${businessId}
        and ${activityLogs.type} = 'quote.sent'
        and ${activityLogs.quoteId} is not null
        and ${activityLogs.actorUserId} is not null
      group by ${activityLogs.quoteId}
    )
    select
      attributed.user_id as user_id,
      count(*) filter (
        where ${quotes.sentAt} >= ${since.toISOString()}
          and ${quotes.sentAt} < ${until.toISOString()}
      )::int as sent,
      count(*) filter (
        where ${quotes.sentAt} >= ${since.toISOString()}
          and ${quotes.sentAt} < ${until.toISOString()}
          and ${quotes.status} = 'accepted'
      )::int as accepted,
      count(*) filter (
        where ${quotes.sentAt} >= ${since.toISOString()}
          and ${quotes.sentAt} < ${until.toISOString()}
          and ${quotes.status} in ('accepted', 'rejected', 'expired')
      )::int as decided,
      coalesce(
        sum(${quotes.totalInCents}) filter (
          where ${quotes.status} = 'accepted'
            and ${quotes.acceptedAt} >= ${since.toISOString()}
            and ${quotes.acceptedAt} < ${until.toISOString()}
        ),
        0
      )::bigint as value
    from ${quotes}
    inner join attributed on attributed.quote_id = ${quotes.id}
    where ${quotes.businessId} = ${businessId}
      and ${quotes.deletedAt} is null
    group by attributed.user_id
  `);

  return rows.map((row) => ({
    userId: row.user_id,
    sent: num(row.sent),
    accepted: num(row.accepted),
    decided: num(row.decided),
    valueWonInCents: num(row.value),
  }));
}

async function getTeamFollowUpsCompleted(
  businessId: string,
  since: Date,
  until: Date,
): Promise<Array<{ userId: string; completed: number }>> {
  const rows = await executeRows<{ user_id: string; completed: string | number }>(sql`
    select
      ${activityLogs.actorUserId} as user_id,
      count(*)::int as completed
    from ${activityLogs}
    where ${activityLogs.businessId} = ${businessId}
      and ${activityLogs.type} = 'follow_up.completed'
      and ${activityLogs.actorUserId} is not null
      and ${activityLogs.createdAt} >= ${since.toISOString()}
      and ${activityLogs.createdAt} < ${until.toISOString()}
    group by ${activityLogs.actorUserId}
  `);

  return rows.map((row) => ({ userId: row.user_id, completed: num(row.completed) }));
}

async function getTeamWorkload(businessId: string): Promise<TeamData["workload"]> {
  const [inquiryRow] = await executeRows<{
    open: string | number;
    unviewed: string | number;
    oldest_unviewed_hours: string | number | null;
  }>(sql`
    select
      count(*) filter (
        where ${inquiries.status} not in ('won', 'lost', 'archived')
      )::int as open,
      count(*) filter (
        where ${inquiries.status} not in ('won', 'lost', 'archived')
          and ${inquiries.firstViewedAt} is null
      )::int as unviewed,
      max(extract(epoch from (now() - ${inquiries.submittedAt})) / 3600) filter (
        where ${inquiries.status} not in ('won', 'lost', 'archived')
          and ${inquiries.firstViewedAt} is null
      ) as oldest_unviewed_hours
    from ${inquiries}
    where ${inquiries.businessId} = ${businessId}
      and ${inquiries.deletedAt} is null
      and ${inquiries.archivedAt} is null
  `);

  const [followUpRow] = await executeRows<{ pending: string | number }>(sql`
    select count(*) filter (where ${followUps.status} = 'pending')::int as pending
    from ${followUps}
    where ${followUps.businessId} = ${businessId}
      and ${followUps.deletedAt} is null
  `);

  const oldest = numOrNull(inquiryRow?.oldest_unviewed_hours);
  return {
    openInquiries: num(inquiryRow?.open),
    unviewedInquiries: num(inquiryRow?.unviewed),
    oldestUnviewedHours:
      num(inquiryRow?.unviewed) > 0 && oldest !== null && oldest > 0 ? oldest : null,
    pendingFollowUps: num(followUpRow?.pending),
  };
}

async function getTeamSlaRows(
  businessId: string,
  since: Date,
  until: Date,
): Promise<{
  breached: number;
  submitted: number;
  byMember: Array<{ userId: string | null; count: number }>;
}> {
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();

  const [summaryRows, memberRows] = await Promise.all([
    executeRows<{ submitted: string | number; breached: string | number }>(sql`
      select
        count(*)::int as submitted,
        count(*) filter (
          where (
            ${inquiries.firstViewedAt} is null
            and ${inquiries.submittedAt} <= now() - interval '24 hours'
          )
          or ${inquiries.firstViewedAt} > ${inquiries.submittedAt} + interval '24 hours'
        )::int as breached
      from ${inquiries}
      where ${inquiries.businessId} = ${businessId}
        and ${inquiries.deletedAt} is null
        and ${inquiries.submittedAt} >= ${sinceIso}
        and ${inquiries.submittedAt} < ${untilIso}
    `),
    executeRows<{ user_id: string | null; count: string | number }>(sql`
      select
        ${inquiries.firstViewedBy} as user_id,
        count(*)::int as count
      from ${inquiries}
      where ${inquiries.businessId} = ${businessId}
        and ${inquiries.deletedAt} is null
        and ${inquiries.submittedAt} >= ${sinceIso}
        and ${inquiries.submittedAt} < ${untilIso}
        and (
          ${inquiries.firstViewedAt} > ${inquiries.submittedAt} + interval '24 hours'
          or (
            ${inquiries.firstViewedAt} is null
            and ${inquiries.submittedAt} <= now() - interval '24 hours'
          )
        )
      group by ${inquiries.firstViewedBy}
    `),
  ]);

  return {
    submitted: num(summaryRows[0]?.submitted),
    breached: num(summaryRows[0]?.breached),
    byMember: memberRows.map((row) => ({
      userId: row.user_id,
      count: num(row.count),
    })),
  };
}

async function getTeamCohorts(
  businessId: string,
  months: MonthBucket[],
): Promise<AnalyticsCohortRow[]> {
  const monthsStart = months[0]?.start ?? new Date();
  const rows = await executeRows<{
    month_key: string;
    size: string | number;
    quoted: string | number;
    won: string | number;
  }>(sql`
    select
      to_char(date_trunc('month', ${inquiries.submittedAt}), 'YYYY-MM') as month_key,
      count(*)::int as size,
      count(*) filter (where exists (
        select 1 from ${quotes}
        where ${quotes.inquiryId} = ${inquiries.id}
          and ${quotes.deletedAt} is null
          and ${quotes.sentAt} is not null
      ))::int as quoted,
      count(*) filter (where exists (
        select 1 from ${quotes}
        where ${quotes.inquiryId} = ${inquiries.id}
          and ${quotes.deletedAt} is null
          and ${quotes.status} = 'accepted'
      ))::int as won
    from ${inquiries}
    where ${inquiries.businessId} = ${businessId}
      and ${inquiries.deletedAt} is null
      and ${inquiries.submittedAt} >= ${monthsStart.toISOString()}
    group by 1
  `);

  const byMonth = new Map(rows.map((row) => [row.month_key, row]));

  return months.map((month) => {
    const row = byMonth.get(month.key);
    const size = num(row?.size);
    const won = num(row?.won);

    return {
      monthKey: month.key,
      label: month.label,
      size,
      quoted: num(row?.quoted),
      won,
      conversionRate: rate(won, size),
    };
  });
}

async function getTeamBenchmarkOwn(
  businessId: string,
  since: Date,
  until: Date,
): Promise<{
  formConversionRate: number | null;
  quoteAcceptanceRate: number | null;
  avgResponseHours: number | null;
}> {
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();

  const [row] = await executeRows<{
    inquiries: string | number;
    sent: string | number;
    accepted: string | number;
    avg_hours: string | number | null;
  }>(sql`
    select
      (select count(*) from ${inquiries}
        where ${inquiries.businessId} = ${businessId}
          and ${inquiries.deletedAt} is null
          and ${inquiries.submittedAt} >= ${sinceIso}
          and ${inquiries.submittedAt} < ${untilIso})::int as inquiries,
      (select count(*) from ${quotes}
        where ${quotes.businessId} = ${businessId}
          and ${quotes.deletedAt} is null
          and ${quotes.sentAt} >= ${sinceIso}
          and ${quotes.sentAt} < ${untilIso})::int as sent,
      (select count(*) from ${quotes}
        where ${quotes.businessId} = ${businessId}
          and ${quotes.deletedAt} is null
          and ${quotes.sentAt} >= ${sinceIso}
          and ${quotes.sentAt} < ${untilIso}
          and ${quotes.status} = 'accepted')::int as accepted,
      (select avg(extract(epoch from (quoted.first_quote_at - ${inquiries.submittedAt})) / 3600)
        from ${inquiries}
        inner join (
          select ${quotes.inquiryId} as inquiry_id, min(${quotes.createdAt}) as first_quote_at
          from ${quotes}
          where ${quotes.businessId} = ${businessId}
            and ${quotes.deletedAt} is null
            and ${quotes.inquiryId} is not null
          group by ${quotes.inquiryId}
        ) quoted on quoted.inquiry_id = ${inquiries.id}
        where ${inquiries.businessId} = ${businessId}
          and ${inquiries.submittedAt} >= ${sinceIso}
          and ${inquiries.submittedAt} < ${untilIso}) as avg_hours
  `);

  const inquiriesCount = num(row?.inquiries);
  const sent = num(row?.sent);

  return {
    formConversionRate: inquiriesCount > 0 ? rate(sent, inquiriesCount) : null,
    quoteAcceptanceRate: sent > 0 ? rate(num(row?.accepted), sent) : null,
    avgResponseHours: numOrNull(row?.avg_hours),
  };
}

async function getTeamActivitySeries(
  businessId: string,
  months: MonthBucket[],
  members: TeamMemberRow[],
): Promise<TeamData["activitySeries"]> {
  const monthsStart = months[0]?.start ?? new Date();

  const rows = await executeRows<{
    month_key: string;
    user_id: string;
    count: string | number;
  }>(sql`
    select
      to_char(date_trunc('month', ${activityLogs.createdAt}), 'YYYY-MM') as month_key,
      ${activityLogs.actorUserId} as user_id,
      count(*)::int as count
    from ${activityLogs}
    where ${activityLogs.businessId} = ${businessId}
      and ${activityLogs.type} in ('quote.sent', 'follow_up.completed')
      and ${activityLogs.actorUserId} is not null
      and ${activityLogs.createdAt} >= ${monthsStart.toISOString()}
    group by 1, 2
  `);

  const countsByMember = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const byMonth = countsByMember.get(row.user_id) ?? new Map<string, number>();
    byMonth.set(row.month_key, num(row.count));
    countsByMember.set(row.user_id, byMonth);
  }

  return {
    bucketLabels: months.map((month) => month.label),
    members: members.map((member) => ({
      userId: member.userId,
      name: member.name,
      counts: months.map(
        (month) => countsByMember.get(member.userId)?.get(month.key) ?? 0,
      ),
    })),
  };
}

async function computeTeamData({
  businessId,
  window,
  plan,
}: {
  businessId: string;
  window: AnalyticsWindow;
  plan: PlanTier;
}): Promise<TeamData> {
  const meta = await getAnalyticsBusinessMetaUncached(businessId);
  const { since, until } = window;
  const months = recentMonthBuckets(TEAM_MONTH_COUNT);

  const [members, views, quoteActivity, followUpsCompleted, workload, sla, cohorts, benchmarkOwn] =
    await Promise.all([
      getTeamMemberRows(businessId),
      getTeamInquiryViews(businessId, since, until),
      getTeamQuoteActivity(businessId, since, until),
      getTeamFollowUpsCompleted(businessId, since, until),
      getTeamWorkload(businessId),
      getTeamSlaRows(businessId, since, until),
      getTeamCohorts(businessId, months),
      getTeamBenchmarkOwn(businessId, since, until),
    ]);

  const viewsByUser = new Map(views.map((row) => [row.userId, row]));
  const quotesByUser = new Map(quoteActivity.map((row) => [row.userId, row]));
  const followUpsByUser = new Map(followUpsCompleted.map((row) => [row.userId, row]));
  const nameByUser = new Map(members.map((member) => [member.userId, member.name]));

  const memberRows: TeamMemberRow[] = members.map((member) => {
    const view = viewsByUser.get(member.userId);
    const quotes = quotesByUser.get(member.userId);
    const followUps = followUpsByUser.get(member.userId);

    return {
      ...member,
      inquiriesViewed: view?.viewed ?? 0,
      quotesSent: quotes?.sent ?? 0,
      valueWonInCents: quotes?.valueWonInCents ?? 0,
      followUpsCompleted: followUps?.completed ?? 0,
      winRate:
        quotes && quotes.decided > 0 ? rate(quotes.accepted, quotes.decided) : null,
      averageResponseHours: view?.averageHours ?? null,
      slaBreaches: view?.breaches ?? 0,
    };
  });

  memberRows.sort(
    (a, b) =>
      b.valueWonInCents - a.valueWonInCents ||
      b.quotesSent - a.quotesSent ||
      a.name.localeCompare(b.name),
  );

  const slaByMember: AnalyticsRankedItem[] = sla.byMember
    .map((row) =>
      rankedItem(
        row.userId ? (nameByUser.get(row.userId) ?? "Former member") : "Not yet viewed",
        row.count,
        sla.breached,
      ),
    )
    .sort((a, b) => b.count - a.count);

  const [activitySeries, benchmarks] = await Promise.all([
    getTeamActivitySeries(businessId, months, memberRows),
    getBenchmarkRows({
      industryCategory: meta.industryCategory,
      sizeTier: plan === "business" ? await getSizeTierForBusiness(businessId) : null,
      own: benchmarkOwn,
    }),
  ]);

  return {
    currency: meta.currency,
    members: memberRows,
    workload,
    sla: {
      targetHours: RESPONSE_SLA_HOURS,
      breachedInquiries: sla.breached,
      breachRate: rate(sla.breached, sla.submitted),
      byMember: slaByMember,
    },
    cohorts,
    benchmarks,
    activitySeries,
  };
}

export async function getTeamData({
  businessId,
  window,
  plan,
}: {
  businessId: string;
  window: AnalyticsWindow;
  plan: PlanTier;
}): Promise<TeamData> {
  const suffix = windowCacheSuffix(window);

  if (window.preset === "custom") {
    return withCircuitBreaker(`analytics:team:${businessId}:${suffix}`, () =>
      computeTeamData({ businessId, window, plan }),
    );
  }

  return withCircuitBreaker(`analytics:team:${businessId}:${suffix}`, () =>
    getTeamDataCached({ businessId, window, plan }),
  );
}

async function getTeamDataCached({
  businessId,
  window,
  plan,
}: {
  businessId: string;
  window: AnalyticsWindow;
  plan: PlanTier;
}): Promise<TeamData> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessAnalyticsCacheTags(businessId, `team:${windowCacheSuffix(window)}`));

  return computeTeamData({ businessId, window, plan });
}
