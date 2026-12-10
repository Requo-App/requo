/** Candidate selection entry point built on capacity reads. */
/**
 * Atomic capacity reservation (single durable transaction across every
 * enforced dimension) and the candidate selection entry point built on it.
 */
import "server-only";

import { isAiProviderConfigured } from "@/lib/config/ai";
import {
  getModelCatalog,
  type ModelEntry,
} from "@/lib/ai/catalog";
import {
  ROUTING_PROFILES,
} from "@/lib/ai/routing-profiles";
import {
  healthPenalty,
  parseHealth,
  pressurePenalty,
} from "./capacity-selector-health";
import {
  CAPACITY_THRESHOLD,
  getDeadKey,
  getHealthKey,
  getProviderCoolKey,
  providerOf,
  QUOTA_CEILING,
} from "./capacity-selector-keys";
import {
  loadRatioFor,
  numberAt,
  readCapacityValues,
  reserveRank,
  type ScoredModel,
  type SelectionCriteria,
} from "./capacity-selector-selection";

/**
 * Selects the best available models as an ordered list (best first).
 *
 * Profile-driven: the profile's explicit order is the ranking within each
 * capacity tier (available under 80%, then stressed as fallback), with
 * reserve-tier models held last in both tiers. A provider that cannot serve
 * a kind of work is excluded from that chain entirely.
 */
export async function selectModels(
  criteria: SelectionCriteria,
): Promise<`${string}:${string}`[]> {
  const { profile } = criteria;
  const estimatedTokens = Number.isFinite(criteria.estimatedTokens)
    ? Math.max(0, Math.ceil(criteria.estimatedTokens ?? 0))
    : 0;

  const configuredProvider = (prov: string): boolean =>
    isAiProviderConfigured(prov);

  const catalog = getModelCatalog();
  const byId = new Map(catalog.map((e) => [e.modelId, e]));

  let ordered: ModelEntry[];
  if (profile && ROUTING_PROFILES[profile]) {
    const def = ROUTING_PROFILES[profile];
    ordered = def.order
      .map((id) => byId.get(id))
      .filter((e): e is ModelEntry => Boolean(e))
      .filter((e) => {
        if (def.needsTools && !e.toolCapable) return false;
        if (e.quality < def.minQuality) return false;
        const prov = providerOf(e.modelId);
        if (def.excludedProviders.includes(prov)) return false;
        if (!configuredProvider(prov)) return false;
        return true;
      });
  } else {
    // Legacy path (criteria-based callers and tests): filter then apply
    // preferProviders ordering.
    const { needsTools, minQuality = 1, preferProviders } = criteria;
    let eligible = catalog.filter((cap) => {
      if (needsTools && !cap.toolCapable) return false;
      if (cap.quality < minQuality) return false;
      if (!configuredProvider(providerOf(cap.modelId))) return false;
      return true;
    });
    if (preferProviders?.length) {
      eligible = [
        ...eligible.filter((cap) =>
          preferProviders.some((p) => cap.modelId.startsWith(p + ":")),
        ),
        ...eligible.filter(
          (cap) =>
            !preferProviders.some((p) => cap.modelId.startsWith(p + ":")),
        ),
      ];
    }
    ordered = eligible;
  }

  // A payload larger than a candidate's context window can never succeed.
  // Filtering it here saves a doomed provider call; the fallback wrapper's
  // oversized escalation still covers estimation error.
  ordered = ordered.filter(
    (entry) => estimatedTokens === 0 || estimatedTokens <= entry.contextWindow,
  );

  // One batched cache read for every candidate: dead markers, provider
  // cooldowns, quota counters, and success/latency health. Previously this was
  // a serial fan-out of ~10 round-trips per candidate.
  const values = await readCapacityValues(ordered);

  ordered = ordered.filter((entry) => {
    const provider = providerOf(entry.modelId);
    if (numberAt(values, getDeadKey(entry.modelId)) > 0) return false;
    if (provider && numberAt(values, getProviderCoolKey(provider)) > 0) {
      return false;
    }
    return true;
  });

  const rankInProfile = new Map(ordered.map((e, i) => [e.modelId, i]));
  const scored: ScoredModel[] = ordered.map((cap) => {
    const loadRatio = loadRatioFor(cap, values, estimatedTokens);
    const health = parseHealth(values.get(getHealthKey(cap.modelId)));
    const profileRank = rankInProfile.get(cap.modelId) ?? 0;
    return {
      ...cap,
      loadRatio,
      health,
      score:
        profileRank + pressurePenalty(loadRatio) + healthPenalty(health),
    };
  });

  const available = scored.filter((m) => m.loadRatio < CAPACITY_THRESHOLD);
  const stressed = scored.filter(
    (m) => m.loadRatio >= CAPACITY_THRESHOLD && m.loadRatio < QUOTA_CEILING,
  );

  // Within the available tier, profile rank is the base score; observed
  // pressure/health only demote. Reserve entries stay last in both tiers no
  // matter how good their score is. Ties fall back to the explicit profile
  // order, so the intent encoded in routing-profiles.ts still wins.
  const compareAvailable = (a: ScoredModel, b: ScoredModel) => {
    const tier = reserveRank(a) - reserveRank(b);
    if (tier !== 0) return tier;
    if (a.score !== b.score) return a.score - b.score;
    return (
      (rankInProfile.get(a.modelId) ?? 0) - (rankInProfile.get(b.modelId) ?? 0)
    );
  };
  available.sort(compareAvailable);
  // Stressed: least-loaded first as last resort, reserve still held back.
  stressed.sort((a, b) => {
    const tier = reserveRank(a) - reserveRank(b);
    if (tier !== 0) return tier;
    if (a.loadRatio !== b.loadRatio) return a.loadRatio - b.loadRatio;
    return a.score - b.score;
  });

  return [...available, ...stressed].map((m) => m.modelId);
}

