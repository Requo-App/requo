/** Business money snapshot (receivables and revenue aggregates). */
import "server-only";

import {
  and,
  eq,
  gte,
  isNull,
  lt,
  sql,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import type {
  BusinessMoneySnapshot,
} from "@/features/businesses/types";
import {
  getEffectiveQuoteStatus,
  getOperationalQuoteCondition,
} from "@/features/quotes/queries";
import {
  getBusinessOverviewCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";
import { db } from "@/lib/db/client";
import { businesses, quotes } from "@/lib/db/schema";
export function createEmptyBusinessMoneySnapshot(): BusinessMoneySnapshot {
  return {
    currency: "USD",
    wonInCents: 0,
    wonCount: 0,
    inPlayInCents: 0,
    inPlayCount: 0,
    wonInCentsPrior: 0,
    wonCountPrior: 0,
  };
}

/**
 * Lightweight money snapshot for the dashboard KPI row. Available to all
 * plans — deliberately NOT gated behind the analytics entitlement. Both
 * figures are quote-derived sums in the business's default currency.
 */
export async function _getBusinessMoneySnapshot(
  businessId: string,
): Promise<BusinessMoneySnapshot> {
  try {
    return await withCircuitBreaker(
      `dashboard:money:${businessId}`,
      () => getCachedBusinessMoneySnapshot(businessId),
    );
  } catch (error) {
    console.error(
      "Failed to load business money snapshot.",
      { businessId },
      error,
    );

    return createEmptyBusinessMoneySnapshot();
  }
}

/**
 * Two-layer read (AGENTS.md "Performance & Caching"): the inner `"use cache"`
 * function handles cross-request reuse and tag invalidation, while this outer
 * `React.cache()` dedupes within a single request so the KPI row and any
 * other region reading money figures share one call instead of repeating it.
 */
export const getBusinessMoneySnapshot = cache(_getBusinessMoneySnapshot);

export async function getCachedBusinessMoneySnapshot(
  businessId: string,
): Promise<BusinessMoneySnapshot> {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessOverviewCacheTags(businessId));

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
  const today = new Date().toISOString().slice(0, 10);

  const [currencyRow, wonRows, priorRows, inPlayRows] = await Promise.all([
    db
      .select({ defaultCurrency: businesses.defaultCurrency })
      .from(businesses)
      .where(eq(businesses.id, businessId))
      .limit(1),
    db
      .select({
        totalInCents: sql<number>`coalesce(sum(${quotes.totalInCents}), 0)`,
        count: sql<number>`count(*)`,
      })
      .from(quotes)
      .where(
        and(
          eq(quotes.businessId, businessId),
          getOperationalQuoteCondition(),
          eq(quotes.status, "accepted"),
          gte(quotes.acceptedAt, thirtyDaysAgo),
        ),
      ),
    // Prior-window wins: the same accepted predicate, windowed 30–60 days
    // ago, so the home stat card can show a real period-over-period delta.
    db
      .select({
        totalInCents: sql<number>`coalesce(sum(${quotes.totalInCents}), 0)`,
        count: sql<number>`count(*)`,
      })
      .from(quotes)
      .where(
        and(
          eq(quotes.businessId, businessId),
          getOperationalQuoteCondition(),
          eq(quotes.status, "accepted"),
          gte(quotes.acceptedAt, sixtyDaysAgo),
          lt(quotes.acceptedAt, thirtyDaysAgo),
        ),
      ),
    db
      .select({
        totalInCents: sql<number>`coalesce(sum(${quotes.totalInCents}), 0)`,
        count: sql<number>`count(*)`,
      })
      .from(quotes)
      .where(
        and(
          eq(quotes.businessId, businessId),
          getOperationalQuoteCondition(),
          sql`${getEffectiveQuoteStatus} = 'sent'::quote_status`,
          isNull(quotes.customerRespondedAt),
          gte(quotes.validUntil, today),
        ),
      ),
  ]);

  return {
    currency: currencyRow[0]?.defaultCurrency ?? "USD",
    wonInCents: Number(wonRows[0]?.totalInCents ?? 0),
    wonCount: Number(wonRows[0]?.count ?? 0),
    inPlayInCents: Number(inPlayRows[0]?.totalInCents ?? 0),
    inPlayCount: Number(inPlayRows[0]?.count ?? 0),
    wonInCentsPrior: Number(priorRows[0]?.totalInCents ?? 0),
    wonCountPrior: Number(priorRows[0]?.count ?? 0),
  };
}

/**
 * Inner cached lookup for the public `/businesses/[slug]` page and its
 * `generateMetadata`. Tagged with slug-scoped tags so mutations that change
 * public profile data (see task 8.2) can call
 * `revalidateTag(...getPublicBusinessProfileCacheTags(slug))` regardless of
 * whether the caller currently holds the business id.
 *
 * Must not call `cookies()` or `headers()` — `"use cache"` bodies have to be
 * request-agnostic. The outer `React.cache()` wrapper below gives us
 * per-request deduplication so the page and `generateMetadata` share a
 * single DB round-trip.
 */
