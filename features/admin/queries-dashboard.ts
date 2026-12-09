/**
 * Admin dashboard landing queries: counts, overview metrics, recent activity.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  and,
  count,
  desc,
  eq,
  gte,
  isNotNull,
  isNull,
  sql,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import {
  ADMIN_DASHBOARD_TARGET_ID,
  ADMIN_MAX_RECENT_ACTIVITY_LIMIT,
  ADMIN_RECENT_ACTIVITY_LIMIT,
} from "@/features/admin/constants";
import { getAdminActionLabel } from "@/features/admin/labels";
import {
  ADMIN_AUDIT_LOGS_PATH,
  getAdminBusinessDetailPath,
  getAdminEmailDetailPath,
  getAdminInquiryDetailPath,
  getAdminInvoiceDetailPath,
  getAdminQuoteDetailPath,
  getAdminUserDetailPath,
} from "@/features/admin/navigation";
import type {
  AdminDashboardCounts,
  AdminOverviewMetrics,
  AdminRecentActivityItem,
  AdminStatusBreakdown,
} from "@/features/admin/types";
import { inquiryStatuses, type InquiryStatus } from "@/features/inquiries/types";
import { quoteStatuses, type QuoteStatus } from "@/features/quotes/types";
import {
  adminDashboardTag,
} from "@/lib/cache/admin-tags";
import { db } from "@/lib/db/client";
import {
  adminAuditLogs,
  aiTokenLogs,
  businesses,
  businessSubscriptions,
  emailOutbox,
  emailOutboxStatuses,
  inquiries,
  quotes,
  user,
  type EmailOutboxStatus,
} from "@/lib/db/schema";

import { sevenDaysAgo, hoursAgo } from "./queries-shared";

/** Cache life used by the landing dashboard counts (Req 2.3: ≤ 60s). */
const adminDashboardCacheLife = {
  stale: 60,
  revalidate: 60,
  expire: 300,
} as const;

/* ── Dashboard counts ────────────────────────────────────────────────────── */

async function getCachedAdminDashboardCounts(): Promise<AdminDashboardCounts> {
  "use cache";

  cacheLife(adminDashboardCacheLife);
  cacheTag(adminDashboardTag());

  const cutoff = sevenDaysAgo();

  const [
    userCountRows,
    businessCountRows,
    activePlanRows,
    signUpRows,
    inquiryRows,
    quoteRows,
  ] = await Promise.all([
    db.select({ count: count() }).from(user),
    db
      .select({ count: count() })
      .from(businesses)
      .where(isNull(businesses.deletedAt)),
    db
      .select({
        plan: businessSubscriptions.plan,
        count: count(),
      })
      .from(businessSubscriptions)
      .innerJoin(
        businesses,
        eq(businesses.id, businessSubscriptions.businessId),
      )
      .where(
        and(
          eq(businessSubscriptions.status, "active"),
          isNull(businesses.deletedAt),
        ),
      )
      .groupBy(businessSubscriptions.plan),
    db
      .select({ count: count() })
      .from(user)
      .where(gte(user.createdAt, cutoff)),
    db
      .select({ count: count() })
      .from(inquiries)
      .where(
        and(gte(inquiries.submittedAt, cutoff)),
      ),
    db
      .select({ count: count() })
      .from(quotes)
      .where(and(gte(quotes.sentAt, cutoff), isNull(quotes.deletedAt))),
  ]);

  const activeSubscriptionsByPlan: Record<string, number> = {};
  let totalActiveSubscriptions = 0;

  for (const row of activePlanRows) {
    const planCount = Number(row.count ?? 0);
    activeSubscriptionsByPlan[row.plan] = planCount;
    totalActiveSubscriptions += planCount;
  }

  return {
    totalUsers: Number(userCountRows[0]?.count ?? 0),
    totalBusinesses: Number(businessCountRows[0]?.count ?? 0),
    activeSubscriptionsByPlan,
    totalActiveSubscriptions,
    signUpsLast7d: Number(signUpRows[0]?.count ?? 0),
    inquiriesLast7d: Number(inquiryRows[0]?.count ?? 0),
    quotesSentLast7d: Number(quoteRows[0]?.count ?? 0),
  };
}

/**
 * Landing operations dashboard counts.
 *
 * Two-layer cache: the inner `"use cache"` function caches cross-request
 * with a 60-second revalidate cap (Req 2.3), and `React.cache` dedupes
 * within a single render.
 */
export const getAdminDashboardCounts = cache(
  async (): Promise<AdminDashboardCounts> => {
    await requireAdminUser();

    return getCachedAdminDashboardCounts();
  },
);

/* ── Overview metrics ────────────────────────────────────────────────────── */

/**
 * Zero-fill a `GROUP BY status` result into a complete breakdown.
 *
 * Postgres only returns rows for statuses that actually occur, but the
 * Overview renders a full pipeline ("3 new · 0 quoted · 2 won"), so every
 * status is seeded to 0 first and then overwritten by the real counts.
 *
 * `count()` comes back from postgres-js as a string for `bigint`, so the
 * `::int` cast in each query is load-bearing — without it every count would
 * be a numeric string. `Number()` is kept as a belt-and-braces coercion for
 * drivers that still return text.
 */
function toStatusBreakdown<Status extends string>(
  statuses: readonly Status[],
  rows: Array<{ status: Status; count: number | string }>,
): AdminStatusBreakdown<Status> {
  const byStatus = Object.fromEntries(
    statuses.map((status) => [status, 0]),
  ) as Record<Status, number>;

  let total = 0;

  for (const row of rows) {
    const value = Number(row.count ?? 0);
    byStatus[row.status] = value;
    total += value;
  }

  return { total, byStatus };
}

/**
 * Overview aggregates.
 *
 * Aggregate-only by design: every statement below is a `count()` / `GROUP BY`
 * / `FILTER` aggregate, never a row load. The page must stay fast regardless
 * of how much data the platform holds.
 *
 * Index note (no migrations are permitted in this project): `ai_token_logs`
 * and `admin_audit_logs` have global time-leading indexes, so the 24-hour AI
 * window and the activity feed are indexed. `email_outbox`, `inquiries`, and
 * `quotes` only have `business_id`-leading time indexes, so the global
 * `created_at`/`submitted_at` filters here fall back to a scan. That is
 * tolerable because each window is bounded (24h/7d) and the whole payload is
 * cached for 60 seconds — but it is the reason these queries are windowed
 * rather than unbounded.
 */
async function getCachedAdminOverviewMetrics(): Promise<AdminOverviewMetrics> {
  "use cache";

  cacheLife(adminDashboardCacheLife);
  cacheTag(adminDashboardTag());

  const since24h = hoursAgo(24);
  const since7d = sevenDaysAgo();

  const [inquiryRows, quoteRows, email24hRows, email7dRows, aiRows] =
    await Promise.all([
      db
        .select({
          status: inquiries.status,
          count: sql<number>`count(*)::int`,
        })
        .from(inquiries)
        .where(isNull(inquiries.deletedAt))
        .groupBy(inquiries.status),
      db
        .select({
          status: quotes.status,
          count: sql<number>`count(*)::int`,
        })
        .from(quotes)
        .where(isNull(quotes.deletedAt))
        .groupBy(quotes.status),
      db
        .select({
          status: emailOutbox.status,
          count: sql<number>`count(*)::int`,
        })
        .from(emailOutbox)
        .where(gte(emailOutbox.createdAt, since24h))
        .groupBy(emailOutbox.status),
      db
        .select({
          status: emailOutbox.status,
          count: sql<number>`count(*)::int`,
        })
        .from(emailOutbox)
        .where(gte(emailOutbox.createdAt, since7d))
        .groupBy(emailOutbox.status),
      db
        .select({
          calls: sql<number>`count(*)::int`,
          errors: sql<number>`(count(*) filter (where ${aiTokenLogs.status} = 'error'))::int`,
          totalTokens: sql<number>`coalesce(sum(${aiTokenLogs.totalTokens}), 0)::int`,
          // `estimated_cost_cents` is nullable: unpriced models log NULL, so
          // the sum silently excludes them. `unpricedCalls` is what tells the
          // UI this total is a floor, not the real spend.
          estimatedCostCents: sql<number>`coalesce(sum(${aiTokenLogs.estimatedCostCents}), 0)::int`,
          unpricedCalls: sql<number>`(count(*) filter (where ${aiTokenLogs.unpriced}))::int`,
          cacheHits: sql<number>`(count(*) filter (where ${aiTokenLogs.cacheHit}))::int`,
          // avg() is NULL over an empty window; ::float8 keeps postgres-js
          // from handing back a numeric string.
          averageLatencyMs: sql<number | null>`avg(${aiTokenLogs.latencyMs})::float8`,
        })
        .from(aiTokenLogs)
        .where(gte(aiTokenLogs.createdAt, since24h)),
    ]);

  const ai = aiRows[0];

  return {
    inquiries: toStatusBreakdown<InquiryStatus>(inquiryStatuses, inquiryRows),
    quotes: toStatusBreakdown<QuoteStatus>(quoteStatuses, quoteRows),
    email: {
      last24h: toStatusBreakdown<EmailOutboxStatus>(
        emailOutboxStatuses,
        email24hRows,
      ),
      last7d: toStatusBreakdown<EmailOutboxStatus>(
        emailOutboxStatuses,
        email7dRows,
      ),
    },
    ai: {
      calls: Number(ai?.calls ?? 0),
      errors: Number(ai?.errors ?? 0),
      totalTokens: Number(ai?.totalTokens ?? 0),
      estimatedCostCents: Number(ai?.estimatedCostCents ?? 0),
      unpricedCalls: Number(ai?.unpricedCalls ?? 0),
      cacheHits: Number(ai?.cacheHits ?? 0),
      averageLatencyMs:
        ai?.averageLatencyMs == null ? null : Number(ai.averageLatencyMs),
    },
  };
}

/**
 * Overview aggregates for the admin landing page.
 *
 * Same two-layer cache as the dashboard counts: `"use cache"` cross-request
 * with a 60-second cap, `React.cache` for per-render dedupe.
 */
export const getAdminOverviewMetrics = cache(
  async (): Promise<AdminOverviewMetrics> => {
    await requireAdminUser();

    return getCachedAdminOverviewMetrics();
  },
);

/* ── Recent activity ─────────────────────────────────────────────────────── */

/**
 * Where a recent audit row should link.
 *
 * Every admin detail route exists now, so each target type deep-links to
 * its own page. Unknown types fall back to the audit log — which supports
 * `targetType`/`targetId` filtering and is never a dead link.
 */
function buildAdminAuditActivityHref(
  targetType: string,
  targetId: string,
): string {
  if (!targetId || targetId === ADMIN_DASHBOARD_TARGET_ID) {
    return ADMIN_AUDIT_LOGS_PATH;
  }

  switch (targetType) {
    case "user":
      return getAdminUserDetailPath(targetId);
    case "business":
      return getAdminBusinessDetailPath(targetId);
    case "inquiry":
      return getAdminInquiryDetailPath(targetId);
    case "quote":
      return getAdminQuoteDetailPath(targetId);
    case "invoice":
      return getAdminInvoiceDetailPath(targetId);
    case "email":
      return getAdminEmailDetailPath(targetId);
    default:
      return ADMIN_AUDIT_LOGS_PATH;
  }
}

/**
 * Merged activity feed for the Overview page.
 *
 * Four independent `ORDER BY <time> DESC LIMIT n` queries — each one hits an
 * index whose first column is (or leads with) that timestamp where one exists
 * — merged and re-sorted in JS. This is deliberately *not* a SQL `UNION`,
 * because the four sources have different shapes and no shared sort key that
 * Postgres could exploit without materialising all four anyway.
 *
 * `limit` is clamped so a crafted URL cannot turn the feed into a table dump.
 */
export async function getAdminRecentActivity(
  limit: number = ADMIN_RECENT_ACTIVITY_LIMIT,
): Promise<AdminRecentActivityItem[]> {
  await requireAdminUser();

  const boundedLimit = Math.min(
    Math.max(1, Math.trunc(limit)),
    ADMIN_MAX_RECENT_ACTIVITY_LIMIT,
  );

  const [auditRows, inquiryRows, quoteRows, emailRows] = await Promise.all([
    db
      .select({
        id: adminAuditLogs.id,
        action: adminAuditLogs.action,
        adminEmail: adminAuditLogs.adminEmail,
        targetType: adminAuditLogs.targetType,
        targetId: adminAuditLogs.targetId,
        createdAt: adminAuditLogs.createdAt,
      })
      .from(adminAuditLogs)
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(boundedLimit),
    db
      .select({
        id: inquiries.id,
        subject: inquiries.subject,
        customerName: inquiries.customerName,
        submittedAt: inquiries.submittedAt,
        businessName: businesses.name,
      })
      .from(inquiries)
      .leftJoin(businesses, eq(businesses.id, inquiries.businessId))
      .where(isNull(inquiries.deletedAt))
      .orderBy(desc(inquiries.submittedAt))
      .limit(boundedLimit),
    db
      .select({
        id: quotes.id,
        quoteNumber: quotes.quoteNumber,
        customerName: quotes.customerName,
        sentAt: quotes.sentAt,
        totalInCents: quotes.totalInCents,
        currency: quotes.currency,
        businessName: businesses.name,
      })
      .from(quotes)
      .leftJoin(businesses, eq(businesses.id, quotes.businessId))
      .where(and(isNotNull(quotes.sentAt), isNull(quotes.deletedAt)))
      .orderBy(desc(quotes.sentAt))
      .limit(boundedLimit),
    db
      .select({
        id: emailOutbox.id,
        subject: emailOutbox.subject,
        status: emailOutbox.status,
        recipients: emailOutbox.to,
        createdAt: emailOutbox.createdAt,
        businessName: businesses.name,
      })
      .from(emailOutbox)
      .leftJoin(businesses, eq(businesses.id, emailOutbox.businessId))
      .orderBy(desc(emailOutbox.createdAt))
      .limit(boundedLimit),
  ]);

  const items: AdminRecentActivityItem[] = [
    ...auditRows.map((row) => ({
      id: `audit:${row.id}`,
      kind: "audit" as const,
      title: getAdminActionLabel(row.action),
      subtitle: row.adminEmail,
      occurredAt: row.createdAt,
      href: buildAdminAuditActivityHref(row.targetType, row.targetId),
    })),
    ...inquiryRows.map((row) => ({
      id: `inquiry:${row.id}`,
      kind: "inquiry" as const,
      title: row.subject?.trim() || `Inquiry from ${row.customerName}`,
      subtitle: [row.customerName, row.businessName]
        .filter(Boolean)
        .join(" · "),
      occurredAt: row.submittedAt,
      href: getAdminInquiryDetailPath(row.id),
    })),
    ...quoteRows
      .filter((row) => row.sentAt !== null)
      .map((row) => ({
        id: `quote:${row.id}`,
        kind: "quote" as const,
        title: `Quote ${row.quoteNumber} sent`,
        subtitle: [row.businessName, row.customerName]
          .filter(Boolean)
          .join(" · "),
        occurredAt: row.sentAt as Date,
        href: getAdminQuoteDetailPath(row.id),
      })),
    ...emailRows.map((row) => ({
      id: `email:${row.id}`,
      kind: "email" as const,
      title: row.subject,
      subtitle: [row.businessName, row.recipients?.[0]]
        .filter(Boolean)
        .join(" · "),
      occurredAt: row.createdAt,
      href: getAdminEmailDetailPath(row.id),
    })),
  ];

  items.sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());

  return items.slice(0, boundedLimit);
}
