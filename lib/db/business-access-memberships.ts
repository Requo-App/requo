/** Cached memberships and per-slug business context resolution. */
import "server-only";

import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import {
  getPublicBusinessProfileCacheTags,
  hotBusinessCacheLife,
} from "@/lib/cache/business-tags";
import {
  getUserBusinessContextCacheTags,
  getUserMembershipsCacheTags,
  membershipShellCacheLife,
} from "@/lib/cache/shell-tags";
import { withCircuitBreaker } from "@/lib/db/circuit-breaker";

import type {
  BusinessRecordView,
} from "@/features/businesses/lifecycle";
import {
  getBusinessRecordState,
  getBusinessViewCondition,
} from "@/features/businesses/lifecycle";
import type { PlanTier } from "@/lib/plans/plans";
import {
  isValidActiveBusinessSlug,
} from "@/features/businesses/routes";
import { db } from "@/lib/db/client";
import {
  services,
  businessMembers,
  businesses,
} from "@/lib/db/schema";

import {
  getBusinessRoleSortExpression,
} from "./business-access-types";
import {
  applyEffectivePlanTier,
  applyEffectivePlanTiers,
} from "./business-access-plans";
async function getCachedBusinessMemberships(
  userId: string,
  view: BusinessRecordView | "all" = "active",
) {
  "use cache";

  cacheLife(membershipShellCacheLife);
  cacheTag(...getUserMembershipsCacheTags(userId));

  const publicInquiryEnabledSelection = sql<boolean>`coalesce((
    select ${services.publicInquiryEnabled}
    from ${services}
    where ${services.businessId} = ${businesses.id}
      and ${services.isDefault} = true
      and ${services.archivedAt} is null
    limit 1
  ), false)`;

  const memberships = await withCircuitBreaker(
    `shell:memberships:${userId}`,
    () =>
      db
        .select({
          membershipId: businessMembers.id,
          role: businessMembers.role,
          memberJoinedAt: businessMembers.createdAt,
          businessId: businesses.id,
          businessPlan: businesses.plan,
          businessName: businesses.name,
          businessSlug: businesses.slug,
          businessType: businesses.businessType,
          businessLogoStoragePath: businesses.logoStoragePath,
          businessUpdatedAt: businesses.updatedAt,
          defaultCurrency: businesses.defaultCurrency,
          businessTimezone: businesses.timezone,
          publicInquiryEnabled: publicInquiryEnabledSelection,
          recordState: getBusinessRecordState,
          archivedAt: businesses.archivedAt,
          lockedAt: businesses.lockedAt,
          deletedAt: businesses.deletedAt,
        })
        .from(businessMembers)
        .innerJoin(businesses, eq(businessMembers.businessId, businesses.id))
        .where(
          and(
            eq(businessMembers.userId, userId),
            view === "all" ? undefined : getBusinessViewCondition(view),
          ),
        )
        .orderBy(
          getBusinessRoleSortExpression(),
          asc(businesses.name),
          asc(businesses.createdAt),
        ),
  );

  return memberships.map((membership) => ({
    membershipId: membership.membershipId,
    role: membership.role,
    memberJoinedAt: membership.memberJoinedAt,
    business: {
      id: membership.businessId,
      plan: membership.businessPlan as PlanTier,
      name: membership.businessName,
      slug: membership.businessSlug,
      businessType: membership.businessType,
      logoStoragePath: membership.businessLogoStoragePath,
      updatedAt: membership.businessUpdatedAt,
      defaultCurrency: membership.defaultCurrency,
      timezone: membership.businessTimezone,
      publicInquiryEnabled: membership.publicInquiryEnabled,
      recordState: membership.recordState,
      archivedAt: membership.archivedAt,
      lockedAt: membership.lockedAt,
      deletedAt: membership.deletedAt,
    },
  }));
}

export const getBusinessMembershipsForUser = cache(async (
  userId: string,
  view: BusinessRecordView | "all" = "active",
) => {
  const memberships = await getCachedBusinessMemberships(userId, view);

  return applyEffectivePlanTiers(memberships);
});

async function getCachedBusinessContextForMembershipSlug(
  userId: string,
  businessSlug: string,
  includeInactive = true,
) {
  "use cache";

  cacheLife(membershipShellCacheLife);
  cacheTag(...getUserBusinessContextCacheTags(userId, businessSlug));

  const publicInquiryEnabledSelection = sql<boolean>`coalesce((
    select ${services.publicInquiryEnabled}
    from ${services}
    where ${services.businessId} = ${businesses.id}
      and ${services.isDefault} = true
      and ${services.archivedAt} is null
    limit 1
  ), false)`;

  const [context] = await withCircuitBreaker(
    `shell:business-context:${userId}:${businessSlug}`,
    () =>
      db
        .select({
          membershipId: businessMembers.id,
          role: businessMembers.role,
          memberJoinedAt: businessMembers.createdAt,
          businessId: businesses.id,
          businessPlan: businesses.plan,
          businessName: businesses.name,
          businessSlug: businesses.slug,
          businessType: businesses.businessType,
          businessLogoStoragePath: businesses.logoStoragePath,
          businessUpdatedAt: businesses.updatedAt,
          defaultCurrency: businesses.defaultCurrency,
          businessTimezone: businesses.timezone,
          publicInquiryEnabled: publicInquiryEnabledSelection,
          recordState: getBusinessRecordState,
          archivedAt: businesses.archivedAt,
          lockedAt: businesses.lockedAt,
          deletedAt: businesses.deletedAt,
        })
        .from(businessMembers)
        .innerJoin(businesses, eq(businessMembers.businessId, businesses.id))
        .where(
          and(
            eq(businessMembers.userId, userId),
            eq(businesses.slug, businessSlug),
            includeInactive ? undefined : getBusinessViewCondition("active"),
          ),
        )
        .limit(1),
  );

  if (!context) {
    return null;
  }

  return {
    membershipId: context.membershipId,
    role: context.role,
    memberJoinedAt: context.memberJoinedAt,
    business: {
      id: context.businessId,
      plan: context.businessPlan as PlanTier,
      name: context.businessName,
      slug: context.businessSlug,
      businessType: context.businessType,
      logoStoragePath: context.businessLogoStoragePath,
      updatedAt: context.businessUpdatedAt,
      defaultCurrency: context.defaultCurrency,
      timezone: context.businessTimezone,
      publicInquiryEnabled: context.publicInquiryEnabled,
      recordState: context.recordState,
      archivedAt: context.archivedAt,
      lockedAt: context.lockedAt,
      deletedAt: context.deletedAt,
    },
  };
}

export const getBusinessContextForMembershipSlug = cache(async (
  userId: string,
  businessSlug: string,
  includeInactive = true,
) => {
  const context = await getCachedBusinessContextForMembershipSlug(
    userId,
    businessSlug,
    includeInactive,
  );

  return applyEffectivePlanTier(context);
});

/**
 * Whether the slug belongs to a live business, independent of the current
 * session. Dashboard routes check this before authentication so an unknown
 * business URL renders the normal 404 instead of redirecting to /login or
 * /home. Archived and locked businesses still exist; soft-deleted ones do not.
 */
export async function businessSlugExists(businessSlug: string) {
  "use cache";

  cacheLife(hotBusinessCacheLife);
  cacheTag(...getPublicBusinessProfileCacheTags(businessSlug));

  if (!isValidActiveBusinessSlug(businessSlug)) {
    return false;
  }

  const [business] = await withCircuitBreaker(
    `shell:business-slug:${businessSlug}`,
    () =>
      db
        .select({ id: businesses.id })
        .from(businesses)
        .where(
          and(eq(businesses.slug, businessSlug), isNull(businesses.deletedAt)),
        )
        .limit(1),
  );

  return Boolean(business);
}

