/** Plan card catalog data derived from the plan catalog. */

import { getPlanCatalog } from "@/lib/plans/catalog";
import { planTiers } from "@/lib/plans";
import type { PlanTier } from "@/lib/plans/plans";

export type PlanCard = {
  id: PlanTier;
  tagline: string;
  highlights: readonly string[];
};

export function getPlanCards(): PlanCard[] {
  const planCatalog = getPlanCatalog();
  return planTiers.map((plan) => ({
    id: plan,
    tagline: planCatalog[plan].audience,
    highlights: planCatalog[plan].highlights.filter(
      (highlight, index) => index < 4 || highlight.endsWith("live services"),
    ),
  }));
}

