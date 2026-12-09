/**
 * Quota-state classification, the admin capacity snapshot, registered
 * model ids, and per-surface attempt budgets.
 */
import "server-only";

import {
  CLOUDFLARE_DAILY_NEURON_POOL,
  QUOTA_DIMENSIONS,
  getModelCatalog,
  getNeuronPoolOverride,
  type QuotaDimension,
} from "@/lib/ai/catalog";
import {
  parseHealth,
  type ModelHealth,
} from "./capacity-selector-health";
import {
  CAPACITY_THRESHOLD,
  catalogEntryFor,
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
  QUOTA_CEILING,
} from "./capacity-selector-keys";
import {
  loadRatioFor,
  numberAt,
  readCapacityValues,
} from "./capacity-selector-selection";
export type ModelQuotaState =
  | "available"
  | "stressed"
  | "exhausted"
  | "dead"
  | "unknown";

/**
 * Check one model against its modelled free quota.
 *
 * The file importer calls this before each direct Gemini extraction attempt:
 * a model that is absent from the catalog, remembered dead, or already at its
 * quota is skipped without spending a request. "Stressed" is still selectable;
 * it only ranks behind healthy candidates in normal selection.
 */
export async function getModelQuotaState(
  modelId: string,
  estimatedTokens = 0,
): Promise<ModelQuotaState> {
  const entry = catalogEntryFor(modelId);
  if (!entry) return "unknown";
  const values = await readCapacityValues([entry]);
  if (numberAt(values, getDeadKey(modelId)) > 0) return "dead";
  const provider = providerOf(modelId);
  if (provider && numberAt(values, getProviderCoolKey(provider)) > 0) {
    return "exhausted";
  }
  const ratio = loadRatioFor(entry, values, estimatedTokens);
  if (ratio >= QUOTA_CEILING) return "exhausted";
  return ratio >= CAPACITY_THRESHOLD ? "stressed" : "available";
}

// ---------------------------------------------------------------------------
// Dev/debug utilities
// ---------------------------------------------------------------------------

/**
 * Returns current capacity status for all models. Used in dev debug info.
 * Exposes daily, neuron and provider-shared dimensions alongside the
 * existing ones.
 */
export type CapacitySnapshotEntry = {
  modelId: string;
  quality: number;
  rpm: number;
  rpd: number;
  tpm: number;
  tpd: number;
  minuteUsage: number;
  dayUsage: number;
  tokenUsage: number;
  dailyTokenUsage: number;
  /** Only dimensions the provider meters account-wide are populated. */
  providerShared: Record<QuotaDimension, number | null>;
  neuronUsageMilli: number | null;
  neuronPool: number | null;
  loadRatio: number;
  available: boolean;
  quotaExhausted: boolean;
  /** Stale catalog identifier (404) remembered for hours. */
  dead: boolean;
  /** Account-level cooldown after an auth/permission failure. */
  providerCooling: boolean;
  health: ModelHealth;
};

/**
 * Returns current capacity status for all models. Used in dev debug info and
 * the admin AI page. One batched cache read per model feeds every dimension,
 * including the health telemetry used for adaptive ranking.
 */
export async function getCapacitySnapshot(): Promise<CapacitySnapshotEntry[]> {
  const catalog = getModelCatalog();
  // One batched read for the whole catalog instead of a round-trip per model.
  const values = await readCapacityValues(catalog);
  return catalog.map((cap) => {
    const provider = providerOf(cap.modelId);
    const loadRatio = loadRatioFor(cap, values);
    const providerShared: Record<QuotaDimension, number | null> = {
      rpm: null,
      rpd: null,
      tpm: null,
      tpd: null,
    };
    for (const dimension of QUOTA_DIMENSIONS) {
      if (cap.sharedWithProvider.includes(dimension)) {
        providerShared[dimension] = numberAt(
          values,
          getProviderKey(dimension, provider),
        );
      }
    }
    return {
      modelId: cap.modelId,
      quality: cap.quality,
      rpm: cap.limits.rpm,
      rpd: cap.limits.rpd,
      tpm: cap.limits.tpm,
      tpd: cap.limits.tpd,
      minuteUsage: numberAt(values, getRpmKey(cap.modelId)),
      dayUsage: numberAt(values, getRpdKey(cap.modelId)),
      tokenUsage: numberAt(values, getTpmKey(cap.modelId)),
      dailyTokenUsage: numberAt(values, getTpdKey(cap.modelId)),
      providerShared,
      neuronUsageMilli: cap.limits.neuronsPerMillion
        ? numberAt(values, getNeuronKey(provider))
        : null,
      neuronPool: cap.limits.neuronsPerMillion
        ? getNeuronPoolOverride(CLOUDFLARE_DAILY_NEURON_POOL)
        : null,
      loadRatio,
      available: loadRatio < CAPACITY_THRESHOLD,
      quotaExhausted: loadRatio >= QUOTA_CEILING,
      dead: numberAt(values, getDeadKey(cap.modelId)) > 0,
      providerCooling:
        Boolean(provider) &&
        numberAt(values, getProviderCoolKey(provider)) > 0,
      health: parseHealth(values.get(getHealthKey(cap.modelId))),
    };
  });
}

/** Get all registered model IDs for the dev model selector. */
export function getAllRegisteredModelIds(): `${string}:${string}`[] {
  return getModelCatalog().map((cap) => cap.modelId);
}

/**
 * Resets the best-effort usage mirror. Used for testing.
 * Durable counters live in Postgres and end with their window; a test that
 * needs a clean durable state must clear `ai_capacity_counters` directly.
 * @internal
 */

/** Attempt budget for chat turns — explicit, visible at the call site. */
export const CHAT_MAX_ATTEMPTS = 5;
/** Attempt budget for non-chat (single-shot) generation. */
export const NON_CHAT_MAX_ATTEMPTS = 4;

