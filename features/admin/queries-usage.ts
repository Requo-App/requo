/**
 * Admin usage queries: usage report day buckets and top-businesses rankings.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  and,
  desc,
  eq,
  gte,
  isNotNull,
  sql,
  type SQLWrapper,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import type {
  AdminUsageBusinessResource,
  AdminUsageBusinessRow,
  AdminUsageDay,
  AdminUsageReport,
  AdminUsageResource,
} from "@/features/admin/types";
import {
  adminUsageTag,
} from "@/lib/cache/admin-tags";
import { db } from "@/lib/db/client";
import {
  aiTokenLogs,
  businesses,
  emailOutbox,
  inquiries,
  quotes,
  user,
} from "@/lib/db/schema";

import { adminAiCacheLife } from "./queries-shared";

/* ── Usage ───────────────────────────────────────────────────────────────── */

const ADMIN_USAGE_MAX_DAYS = 90;

function resolveUsageDays(days: number | undefined): number {
  if (!days || !Number.isFinite(days)) {
    return 30;
  }

  return Math.min(Math.max(1, Math.trunc(days)), ADMIN_USAGE_MAX_DAYS);
}

type UsageDayBuckets = Record<AdminUsageResource, Map<string, number>>;

function emptyUsageBuckets(): UsageDayBuckets {
  return {
    signups: new Map(),
    businesses: new Map(),
    inquiries: new Map(),
    quotes: new Map(),
    emails: new Map(),
    aiCalls: new Map(),
  };
}

function toDayKey(value: string): string {
  return value.slice(0, 10);
}

async function getCachedAdminUsageReport(
  days: number,
): Promise<AdminUsageReport> {
  "use cache";

  cacheLife(adminAiCacheLife);
  cacheTag(adminUsageTag());

  const resolvedDays = resolveUsageDays(days);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const since = new Date(today);
  since.setUTCDate(since.getUTCDate() - (resolvedDays - 1));

  const dayKey = (column: SQLWrapper) =>
    sql<string>`date_trunc('day', ${column})::date::text`;

  const [
    signupRows,
    businessRows,
    inquiryRows,
    quoteRows,
    emailRows,
    aiRows,
    aiSpendRows,
  ] = await Promise.all([
    db
      .select({ day: dayKey(user.createdAt), count: sql<number>`count(*)::int` })
      .from(user)
      .where(gte(user.createdAt, since))
      .groupBy(sql`1`),
    db
      .select({ day: dayKey(businesses.createdAt), count: sql<number>`count(*)::int` })
      .from(businesses)
      .where(gte(businesses.createdAt, since))
      .groupBy(sql`1`),
    db
      .select({ day: dayKey(inquiries.submittedAt), count: sql<number>`count(*)::int` })
      .from(inquiries)
      .where(gte(inquiries.submittedAt, since))
      .groupBy(sql`1`),
    db
      .select({ day: dayKey(quotes.sentAt), count: sql<number>`count(*)::int` })
      .from(quotes)
      .where(
        and(gte(quotes.sentAt, since), isNotNull(quotes.sentAt)),
      )
      .groupBy(sql`1`),
    db
      .select({ day: dayKey(emailOutbox.sentAt), count: sql<number>`count(*)::int` })
      .from(emailOutbox)
      .where(
        and(gte(emailOutbox.sentAt, since), isNotNull(emailOutbox.sentAt)),
      )
      .groupBy(sql`1`),
    db
      .select({ day: dayKey(aiTokenLogs.createdAt), count: sql<number>`count(*)::int` })
      .from(aiTokenLogs)
      .where(gte(aiTokenLogs.createdAt, since))
      .groupBy(sql`1`),
    db
      .select({
        tokens: sql<number>`coalesce(sum(${aiTokenLogs.totalTokens}), 0)::int`,
        costCents: sql<number>`coalesce(sum(${aiTokenLogs.estimatedCostCents}), 0)::int`,
        unpriced: sql<number>`count(*) filter (where ${aiTokenLogs.estimatedCostCents} is null)::int`,
      })
      .from(aiTokenLogs)
      .where(gte(aiTokenLogs.createdAt, since)),
  ]);

  const buckets = emptyUsageBuckets();
  const sources: Array<[AdminUsageResource, typeof signupRows]> = [
    ["signups", signupRows],
    ["businesses", businessRows],
    ["inquiries", inquiryRows],
    ["quotes", quoteRows],
    ["emails", emailRows],
    ["aiCalls", aiRows],
  ];

  for (const [resource, rows] of sources) {
    for (const row of rows) {
      buckets[resource].set(toDayKey(row.day), Number(row.count ?? 0));
    }
  }

  const series: AdminUsageDay[] = [];
  const totals: Record<AdminUsageResource, number> = {
    signups: 0,
    businesses: 0,
    inquiries: 0,
    quotes: 0,
    emails: 0,
    aiCalls: 0,
  };

  for (let index = resolvedDays - 1; index >= 0; index--) {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() - index);
    const key = date.toISOString().slice(0, 10);

    const day: AdminUsageDay = {
      date: key,
      signups: buckets.signups.get(key) ?? 0,
      businesses: buckets.businesses.get(key) ?? 0,
      inquiries: buckets.inquiries.get(key) ?? 0,
      quotesSent: buckets.quotes.get(key) ?? 0,
      emailsSent: buckets.emails.get(key) ?? 0,
      aiCalls: buckets.aiCalls.get(key) ?? 0,
    };

    totals.signups += day.signups;
    totals.businesses += day.businesses;
    totals.inquiries += day.inquiries;
    totals.quotes += day.quotesSent;
    totals.emails += day.emailsSent;
    totals.aiCalls += day.aiCalls;

    series.push(day);
  }

  return {
    days: resolvedDays,
    from: series[0]?.date ?? "",
    to: series[series.length - 1]?.date ?? "",
    series,
    totals,
    aiTokens: Number(aiSpendRows[0]?.tokens ?? 0),
    aiCostCents: Number(aiSpendRows[0]?.costCents ?? 0),
    aiUnpricedCalls: Number(aiSpendRows[0]?.unpriced ?? 0),
  };
}

/**
 * Platform activity per day for `/admin/usage`.
 *
 * Seven bounded aggregates merged and zero-filled in
 * JS (six per-day `date_trunc('day', …)` series plus one range-wide AI
 * spend rollup). No storage-usage series exists, so none is shown.
 * `"use cache"` is argument-scoped, so each day-range caches separately
 * for 60 seconds.
 */
export const getAdminUsageReport = cache(
  async (days = 30): Promise<AdminUsageReport> => {
    await requireAdminUser();

    return getCachedAdminUsageReport(days);
  },
);

const ADMIN_USAGE_TOP_BUSINESSES_LIMIT = 10;

async function getCachedAdminUsageTopBusinesses(
  days: number,
  resource: AdminUsageBusinessResource,
): Promise<AdminUsageBusinessRow[]> {
  "use cache";

  cacheLife(adminAiCacheLife);
  cacheTag(adminUsageTag());

  const resolvedDays = resolveUsageDays(days);
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (resolvedDays - 1));

  function toRows(
    rows: Array<{ businessId: string; businessName: string; count: number | string }>,
  ): AdminUsageBusinessRow[] {
    return rows.map((row) => ({
      businessId: row.businessId,
      businessName: row.businessName,
      count: Number(row.count ?? 0),
    }));
  }

  switch (resource) {
    case "inquiries": {
      const rows = await db
        .select({
          businessId: inquiries.businessId,
          businessName: businesses.name,
          count: sql<number>`count(*)::int`,
        })
        .from(inquiries)
        .innerJoin(businesses, eq(businesses.id, inquiries.businessId))
        .where(gte(inquiries.submittedAt, since))
        .groupBy(inquiries.businessId, businesses.name)
        .orderBy(desc(sql`count(*)`))
        .limit(ADMIN_USAGE_TOP_BUSINESSES_LIMIT);

      return toRows(rows);
    }
    case "quotes": {
      const rows = await db
        .select({
          businessId: quotes.businessId,
          businessName: businesses.name,
          count: sql<number>`count(*)::int`,
        })
        .from(quotes)
        .innerJoin(businesses, eq(businesses.id, quotes.businessId))
        .where(and(gte(quotes.sentAt, since), isNotNull(quotes.sentAt)))
        .groupBy(quotes.businessId, businesses.name)
        .orderBy(desc(sql`count(*)`))
        .limit(ADMIN_USAGE_TOP_BUSINESSES_LIMIT);

      return toRows(rows);
    }
    case "emails": {
      const rows = await db
        .select({
          businessId: emailOutbox.businessId,
          businessName: businesses.name,
          count: sql<number>`count(*)::int`,
        })
        .from(emailOutbox)
        .innerJoin(businesses, eq(businesses.id, emailOutbox.businessId))
        .where(
          and(
            gte(emailOutbox.sentAt, since),
            isNotNull(emailOutbox.sentAt),
            isNotNull(emailOutbox.businessId),
          ),
        )
        .groupBy(emailOutbox.businessId, businesses.name)
        .orderBy(desc(sql`count(*)`))
        .limit(ADMIN_USAGE_TOP_BUSINESSES_LIMIT);

      // The inner join already excludes null business ids; the cast only
      // satisfies the row type.
      return toRows(
        rows as Array<{ businessId: string; businessName: string; count: number }>,
      );
    }
    case "aiCalls": {
      const rows = await db
        .select({
          businessId: aiTokenLogs.businessId,
          businessName: businesses.name,
          count: sql<number>`count(*)::int`,
        })
        .from(aiTokenLogs)
        .innerJoin(businesses, eq(businesses.id, aiTokenLogs.businessId))
        .where(gte(aiTokenLogs.createdAt, since))
        .groupBy(aiTokenLogs.businessId, businesses.name)
        .orderBy(desc(sql`count(*)`))
        .limit(ADMIN_USAGE_TOP_BUSINESSES_LIMIT);

      return toRows(rows);
    }
  }
}

/**
 * Highest-consuming businesses for one resource over the trailing window.
 *
 * Cross-business view backing the usage page's top-consumers table.
 * `businessId` is non-nullable on every source except `email_outbox`,
 * which filters nulls out explicitly.
 */
export const getAdminUsageTopBusinesses = cache(
  async (
    days = 30,
    resource: AdminUsageBusinessResource = "inquiries",
  ): Promise<AdminUsageBusinessRow[]> => {
    await requireAdminUser();

    return getCachedAdminUsageTopBusinesses(days, resource);
  },
);
