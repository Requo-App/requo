/** Effective-plan overlay for business contexts (cached subscription rows win over the denormalized plan column). */
import "server-only";

import { getCachedEffectivePlanForBusiness } from "@/lib/billing/subscription-service";

import type { BusinessContext } from "./business-access-types";
/**
 * Resolve the effective plan for each unique business. Subscriptions and
 * entitlements are business-scoped, so a paid subscription must not grant
 * access to a sibling business.
 *
 * Fail-closed: when subscription resolution throws (DB outage, cache
 * corruption, etc.), the business is mapped to `"free"` rather than left
 * undefined. Falling back to `row.business.plan` would otherwise
 * silently grant whatever the cached column says — which can be stale
 * after a missed cancel/expire webhook.
 */
async function getEffectivePlanByBusinessMap(businessIds: string[]) {
  const uniqueBusinessIds = Array.from(new Set(businessIds));
  const entries = await Promise.all(
    uniqueBusinessIds.map(async (businessId) => {
      try {
        return [
          businessId,
          await getCachedEffectivePlanForBusiness(businessId),
        ] as const;
      } catch (error) {
        console.error(
          "Failed to resolve effective plan for business. Falling back to free.",
          { businessId },
          error,
        );

        return [businessId, "free" as const] as const;
      }
    }),
  );

  return new Map(entries);
}

export async function applyEffectivePlanTiers(
  rows: BusinessContext[],
): Promise<BusinessContext[]> {
  if (rows.length === 0) {
    return [];
  }

  const planByBusiness = await getEffectivePlanByBusinessMap(
    rows.map((row) => row.business.id),
  );

  return rows.map((row) => {
    const plan = planByBusiness.get(row.business.id) ?? "free";
    const context: BusinessContext = {
      membershipId: row.membershipId,
      role: row.role,
      memberJoinedAt: row.memberJoinedAt,
      business: row.business,
    };

    if (plan === row.business.plan) {
      return context;
    }

    return {
      ...context,
      business: {
        ...context.business,
        plan,
      },
    } satisfies BusinessContext;
  });
}

export async function applyEffectivePlanTier(
  row: BusinessContext | null,
): Promise<BusinessContext | null> {
  if (!row) {
    return null;
  }

  const plan =
    (await getEffectivePlanByBusinessMap([row.business.id])).get(
      row.business.id,
    ) ?? "free";
  const context: BusinessContext = {
    membershipId: row.membershipId,
    role: row.role,
    memberJoinedAt: row.memberJoinedAt,
    business: row.business,
  };

  if (plan === row.business.plan) {
    return context;
  }

  return {
    ...context,
    business: {
      ...context.business,
      plan,
    },
  } satisfies BusinessContext;
}
