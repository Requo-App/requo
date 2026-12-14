/**
 * Selection logic: capacity reads and per-dimension load ratios with the
 * 80%-threshold / 100%-ceiling policy.
 */
import "server-only";

import { cacheLayer } from "@/lib/ai/cache-layer";
import {
  CLOUDFLARE_DAILY_NEURON_POOL,
  getNeuronPoolOverride,
  quotaLimit,
  type ModelEntry,
} from "@/lib/ai/catalog";
import {
  type AiRoutingProfile,
} from "@/lib/ai/routing-profiles";
import type { ModelHealth } from "./capacity-selector-health";
import {
  getDeadKey,
  getHealthKey,
  getNeuronKey,
  getProviderCoolKey,
  getProviderKey,
  getRpdKey,
  getRpmKey,
  getTpdKey,
  getTpmKey,
  providerOf,
} from "./capacity-selector-keys";
// ---------------------------------------------------------------------------
// Selection logic
// ---------------------------------------------------------------------------

export type ScoredModel = ModelEntry & {
  loadRatio: number;
  health: ModelHealth;
  score: number;
};

/** 0 for normal models, 1 for reserve — reserve always ranks last. */
export function reserveRank(cap: ModelEntry): number {
  return cap.reserve ? 1 : 0;
}

export type SelectionCriteria = {
  /** Routing profile (preferred). Falls back to loose criteria when omitted. */
  profile?: AiRoutingProfile;
  /** Whether tool calling is required (legacy; profile supplies this). */
  needsTools?: boolean;
  /** Minimum quality score 1-10 (legacy; profile supplies this). */
  minQuality?: number;
  /** Prefer these providers first (legacy). */
  preferProviders?: string[];
  /** Estimated input + output tokens for this request. */
  estimatedTokens?: number;
};

export type CapacityValues = Map<string, unknown>;

export function numberAt(values: CapacityValues, key: string): number {
  const value = values.get(key);
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/**
 * Collect the keys one selection pass needs, so they can be fetched in one
 * batched read. The old implementation issued ~10 cache round-trips per
 * candidate; the chain length multiplied that on every turn.
 */
function capacityKeysFor(entries: ModelEntry[]): string[] {
  const keys = new Set<string>();

  for (const entry of entries) {
    const provider = providerOf(entry.modelId);
    keys.add(getRpmKey(entry.modelId));
    keys.add(getRpdKey(entry.modelId));
    keys.add(getTpmKey(entry.modelId));
    keys.add(getTpdKey(entry.modelId));
    keys.add(getDeadKey(entry.modelId));
    keys.add(getHealthKey(entry.modelId));

    if (provider) {
      keys.add(getProviderCoolKey(provider));
      if (entry.sharedWithProvider.includes("rpm")) {
        keys.add(getProviderKey("rpm", provider));
      }
      if (entry.sharedWithProvider.includes("rpd")) {
        keys.add(getProviderKey("rpd", provider));
      }
      if (entry.sharedWithProvider.includes("tpm")) {
        keys.add(getProviderKey("tpm", provider));
      }
      if (
        entry.sharedWithProvider.includes("tpd") ||
        entry.sharedWithProvider.includes("tpm")
      ) {
        keys.add(getProviderKey("tpd", provider));
      }
    }

    if (entry.limits.neuronsPerMillion) {
      keys.add(getNeuronKey(provider));
    }
  }

  return [...keys];
}

export async function readCapacityValues(entries: ModelEntry[]): Promise<CapacityValues> {
  const keys = capacityKeysFor(entries);
  try {
    const values = await cacheLayer.getMany<unknown>(keys);
    return new Map(keys.map((key, index) => [key, values[index]]));
  } catch {
    // Capacity telemetry is advisory. If the cache is unreachable, selection
    // falls back to profile order and the atomic reservation still refuses a
    // call that would exceed a hard limit.
    return new Map();
  }
}

/**
 * Calculates how "loaded" a model is as a 0-1 ratio.
 * Takes the worst of per-minute, per-day, token, daily-token, neuron, and
 * provider-shared load. `estimatedTokens` is folded into the token dimensions
 * so a model that cannot fit the turn is treated as stressed.
 */
export function loadRatioFor(
  cap: ModelEntry,
  values: CapacityValues,
  estimatedTokens = 0,
): number {
  const provider = providerOf(cap.modelId);
  const minuteCount = numberAt(values, getRpmKey(cap.modelId));
  const dayCount = numberAt(values, getRpdKey(cap.modelId));
  const tokenCount = numberAt(values, getTpmKey(cap.modelId));
  const tpdCount = numberAt(values, getTpdKey(cap.modelId));

  const rpmLimit = quotaLimit(cap, "rpm");
  const rpdLimit = quotaLimit(cap, "rpd");
  const tpmLimit = quotaLimit(cap, "tpm");
  const tpdLimit = quotaLimit(cap, "tpd");

  const minuteLoad = rpmLimit ? (minuteCount + 1) / rpmLimit : 0;
  const dayLoad = rpdLimit ? (dayCount + 1) / rpdLimit : 0;
  const tokenLoad = tpmLimit
    ? (tokenCount + estimatedTokens) / tpmLimit
    : 0;
  const dailyTokenLoad = tpdLimit
    ? (tpdCount + estimatedTokens) / tpdLimit
    : 0;

  let sharedLoad = 0;
  if (provider) {
    const loads: number[] = [];

    if (rpmLimit && cap.sharedWithProvider.includes("rpm")) {
      loads.push(
        (numberAt(values, getProviderKey("rpm", provider)) + 1) / rpmLimit,
      );
    }
    if (rpdLimit && cap.sharedWithProvider.includes("rpd")) {
      loads.push(
        (numberAt(values, getProviderKey("rpd", provider)) + 1) / rpdLimit,
      );
    }
    if (tpmLimit && cap.sharedWithProvider.includes("tpm")) {
      loads.push(
        (numberAt(values, getProviderKey("tpm", provider)) + estimatedTokens) /
          tpmLimit,
      );
    }
    if (
      tpdLimit &&
      (cap.sharedWithProvider.includes("tpd") ||
        cap.sharedWithProvider.includes("tpm"))
    ) {
      loads.push(
        (numberAt(values, getProviderKey("tpd", provider)) + estimatedTokens) /
          tpdLimit,
      );
    }

    if (loads.length > 0) sharedLoad = Math.max(...loads);
  }

  let neuronLoad = 0;
  if (cap.limits.neuronsPerMillion) {
    const pool = getNeuronPoolOverride(CLOUDFLARE_DAILY_NEURON_POOL);
    const neuronMilli = numberAt(values, getNeuronKey(provider));
    const rates = cap.limits.neuronsPerMillion;
    const estimatedNeuronMilli =
      (estimatedTokens * Math.max(rates.input, rates.output)) / 1000;
    neuronLoad =
      pool > 0 ? (neuronMilli + estimatedNeuronMilli) / (pool * 1000) : 0;
  }

  return Math.max(
    minuteLoad,
    dayLoad,
    tokenLoad,
    dailyTokenLoad,
    sharedLoad,
    neuronLoad,
  );
}

