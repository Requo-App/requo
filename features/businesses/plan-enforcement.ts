import "server-only";

import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";

import { hasPaidBusinessSubscriptionSql } from "@/lib/billing/entitlement-sql";
import { getEntitlementPolicy } from "@/lib/deployment";
import { db } from "@/lib/db/client";
import { businesses, userRecentBusinesses } from "@/lib/db/schema";
import { businessSubscriptions } from "@/lib/db/schema/subscriptions";
import type { PlanTier } from "@/lib/plans/plans";
import { getUsageLimit } from "@/lib/plans/usage-limits";

type DatabaseClient =
  | typeof db
  | Parameters<Parameters<typeof db.transaction>[0]>[0];

type ActiveBusinessSummary = {
  id: string;
  name: string;
  slug: string;
  createdAt: Date;
  updatedAt: Date;
  lastOpenedAt: Date | null;
};

/**
 * The only business-count limit is the one-Free-business-per-owner rule.
 * Paid plans never cap the number of businesses an owner can operate.
 */
function getActiveBusinessLimit(plan: PlanTier) {
  // Installations without billing have no Requo Cloud business-count limit.
  if (getEntitlementPolicy() === "full") {
    return null;
  }

  return getUsageLimit(plan, "freeBusinessesPerOwner");
}

function getActiveBusinessCondition(ownerUserId: string) {
  return and(
    eq(businesses.ownerUserId, ownerUserId),
    isNull(businesses.deletedAt),
    isNull(businesses.archivedAt),
    isNull(businesses.lockedAt),
  );
}

export async function listActiveBusinessesForOwner(
  ownerUserId: string,
  client: DatabaseClient = db,
): Promise<ActiveBusinessSummary[]> {
  const rows = await client
    .select({
      id: businesses.id,
      name: businesses.name,
      slug: businesses.slug,
      createdAt: businesses.createdAt,
      updatedAt: businesses.updatedAt,
    })
    .from(businesses)
    .where(getActiveBusinessCondition(ownerUserId))
    .orderBy(
      desc(businesses.updatedAt),
      desc(businesses.createdAt),
      asc(businesses.name),
    );

  if (rows.length === 0) {
    return [];
  }

  const recentRows = await client
    .select({
      businessId: userRecentBusinesses.businessId,
      lastOpenedAt: userRecentBusinesses.lastOpenedAt,
    })
    .from(userRecentBusinesses)
    .where(
      and(
        eq(userRecentBusinesses.userId, ownerUserId),
        inArray(
          userRecentBusinesses.businessId,
          rows.map((business) => business.id),
        ),
      ),
    );

  const recentMap = new Map(
    recentRows.map((row) => [row.businessId, row.lastOpenedAt]),
  );

  return rows
    .map((business) => ({
      ...business,
      lastOpenedAt: recentMap.get(business.id) ?? null,
    }))
    .sort((a, b) => {
      const aTime = a.lastOpenedAt?.getTime() ?? 0;
      const bTime = b.lastOpenedAt?.getTime() ?? 0;

      if (aTime !== bTime) {
        return bTime - aTime;
      }

      return b.updatedAt.getTime() - a.updatedAt.getTime();
    });
}

/**
 * Lists the owner's active businesses that are operating without a paid
 * subscription (free businesses). Used by the downgrade preview to identify
 * the free businesses that must be archived before another business can
 * downgrade to Free.
 */
export async function listActiveFreeBusinessesForOwner(
  ownerUserId: string,
  client: DatabaseClient = db,
): Promise<ActiveBusinessSummary[]> {
  const activeBusinesses = await listActiveBusinessesForOwner(ownerUserId, client);

  if (activeBusinesses.length === 0) {
    return [];
  }

  const paidRows = await client
    .select({ id: businesses.id })
    .from(businesses)
    .leftJoin(
      businessSubscriptions,
      eq(businessSubscriptions.businessId, businesses.id),
    )
    .where(
      and(
        eq(businesses.ownerUserId, ownerUserId),
        inArray(
          businesses.id,
          activeBusinesses.map((business) => business.id),
        ),
        hasPaidBusinessSubscriptionSql(),
      ),
    );

  const paidIds = new Set(paidRows.map((row) => row.id));

  return activeBusinesses.filter((business) => !paidIds.has(business.id));
}

export async function listLockCandidatesForDowngrade({
  ownerUserId,
  targetPlan,
  client = db,
}: {
  ownerUserId: string;
  targetPlan: PlanTier;
  client?: DatabaseClient;
}) {
  const activeBusinessLimit = getActiveBusinessLimit(targetPlan);

  if (targetPlan !== "free" || activeBusinessLimit === null) {
    return {
      activeBusinessLimit,
      activeBusinesses: [] as ActiveBusinessSummary[],
      requiresSelection: false,
    };
  }

  // Downgrading to Free is allowed only when the owner has no other active
  // Free business. The preview lists those businesses so the user can choose
  // to archive them (from the businesses hub) or not downgrade.
  // Legacy owners with multiple Free businesses keep access; the rule only
  // applies to new downgrades and new Free business creation.
  const freeBusinesses = await listActiveFreeBusinessesForOwner(
    ownerUserId,
    client,
  );

  return {
    activeBusinessLimit,
    activeBusinesses: freeBusinesses,
    requiresSelection: freeBusinesses.length >= activeBusinessLimit,
  };
}

/**
 * Enforces the one-Free-business-per-owner rule on a plan change.
 *
 * A downgrade to Free is allowed only when the owner has no other active
 * Free business. Nothing is locked automatically — the downgrade flow must
 * guide the owner to archive a Free business first (from the businesses hub)
 * or keep the paid plan. Paid target plans are never restricted.
 *
 * Returns the ids of the active Free businesses blocking the downgrade.
 */

