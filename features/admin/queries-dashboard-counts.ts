/** Admin dashboard counts query (60s two-layer cache). */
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
  eq,
  gte,
  isNull,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import type {
  AdminDashboardCounts,
} from "@/features/admin/types";
import {
  adminDashboardTag,
} from "@/lib/cache/admin-tags";
import { db } from "@/lib/db/client";
import {
  businesses,
  businessSubscriptions,
  inquiries,
  quotes,
  user,
} from "@/lib/db/schema";

import { sevenDaysAgo } from "./queries-shared";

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

