/**
 * Team tab: member rows, inquiry views, quote activity, workload, SLA, cohorts, benchmarks, activity series.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import {
  getBusinessAnalyticsCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import type { PlanTier } from "@/lib/plans/plans";
import {
  type AnalyticsWindow,
} from "@/features/analytics/lib/window";
import type {
  AnalyticsRankedItem,
  TeamData,
  TeamMemberRow,
} from "@/features/analytics/types";

import { rate, rankedItem, getBenchmarkRows, getSizeTierForBusiness, windowCacheSuffix } from "./queries-shared";
import { getAnalyticsBusinessMetaUncached } from "./queries-meta";

import {
  RESPONSE_SLA_HOURS,
  TEAM_MONTH_COUNT,
  recentMonthBuckets,
} from "./queries-team-shared";
import {
  getTeamFollowUpsCompleted,
  getTeamInquiryViews,
  getTeamMemberRows,
  getTeamQuoteActivity,
} from "./queries-team-members";
import { getTeamSlaRows, getTeamWorkload } from "./queries-team-workload";
import {
  getTeamActivitySeries,
  getTeamBenchmarkOwn,
  getTeamCohorts,
} from "./queries-team-cohorts";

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

