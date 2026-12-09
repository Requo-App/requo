/**
 * Usage tracking: durable request/token counters with cache mirror,
 * exhaustion marking, dead-model memory, and provider auth cooldowns.
 */
import "server-only";

import { cacheLayer } from "@/lib/ai/cache-layer";
import {
  adjustDurableCounters,
  type DurableCounterAdjustment,
} from "@/lib/ai/capacity-store";
import {
  getModelCatalog,
} from "@/lib/ai/catalog";
import {
  classifyProviderFailure,
  type AiFailureKind,
} from "@/lib/ai/errors";
import {
  accountingEntryFor,
  dayTtlSeconds,
  providerOf,
  RPM_TTL_SECONDS,
  TPM_TTL_SECONDS,
  EXHAUSTED_SENTINEL,
  DEAD_MODEL_TTL_SECONDS,
  PROVIDER_AUTH_COOLDOWN_SECONDS,
  getDeadKey,
  getNeuronKey,
  getProviderCoolKey,
  getProviderKey,
  getRpdKey,
  getRpmKey,
  getTpdKey,
  getTpmKey,
} from "./capacity-selector-keys";
// ---------------------------------------------------------------------------
// Usage tracking
// ---------------------------------------------------------------------------

/**
 * Record that a request was made to a model.
 * Increments model-scoped AND provider-scoped counters for shared dimensions.
 *
 * Durable DB counters are authoritative (direct provider paths share the
 * same hard allowance as routed calls); the cache counters are a best-effort
 * selection mirror.
 */
export async function recordModelUsage(modelId: string): Promise<void> {
  const entry = accountingEntryFor(modelId);
  const provider = providerOf(modelId);
  const dayTtl = entry ? dayTtlSeconds(entry.dayResets) : 86_400;
  const durableAdjustments: DurableCounterAdjustment[] = [
    {
      key: getRpmKey(modelId),
      delta: 1,
      ttlSeconds: RPM_TTL_SECONDS,
      whenMissing: 1,
    },
    {
      key: getRpdKey(modelId),
      delta: 1,
      ttlSeconds: dayTtl,
      whenMissing: 1,
    },
  ];
  mirrorCapacity(cacheLayer.increment(getRpmKey(modelId), RPM_TTL_SECONDS));
  mirrorCapacity(cacheLayer.increment(getRpdKey(modelId), dayTtl));
  if (entry && provider) {
    durableAdjustments.push(
      {
        key: getProviderKey("rpm", provider),
        delta: 1,
        ttlSeconds: RPM_TTL_SECONDS,
        whenMissing: 1,
      },
      {
        key: getProviderKey("rpd", provider),
        delta: 1,
        ttlSeconds: dayTtl,
        whenMissing: 1,
      },
    );
    mirrorCapacity(
      cacheLayer.increment(getProviderKey("rpm", provider), RPM_TTL_SECONDS),
    );
    mirrorCapacity(
      cacheLayer.increment(getProviderKey("rpd", provider), dayTtl),
    );
  }
  await recordDurableWrites(durableAdjustments);
}

/**
 * Fire a best-effort cache mirror without blocking or failing the caller.
 * Telemetry is allowed to lag or disappear; the durable store is the
 * authority for hard limits.
 */
export function mirrorCapacity(operation: Promise<unknown>): void {
  void operation.catch((error) => {
    console.warn(
      "[ai-capacity] Cache mirror write failed:",
      error instanceof Error ? error.message : error,
    );
  });
}

/**
 * Commit durable capacity adjustments in one transaction without letting a
 * failure break the caller. A failed write under-counts usage, so it is
 * logged; it must not fail an embedding or extraction that already ran.
 */
async function recordDurableWrites(
  adjustments: DurableCounterAdjustment[],
): Promise<void> {
  if (adjustments.length === 0) return;
  try {
    await adjustDurableCounters(adjustments);
  } catch (error) {
    console.warn(
      "[ai-capacity] Failed to record capacity usage:",
      error instanceof Error ? error.message : error,
    );
  }
}

/**
 * Record token spend, charging model-scoped TPM/TPD plus provider-shared
 * dimensions and the Cloudflare neuron pool.
 */
export async function recordModelTokenUsageDetailed(
  modelId: string,
  usage: { inputTokens: number; outputTokens: number },
): Promise<void> {
  const entry = accountingEntryFor(modelId);
  const total = Math.ceil(
    Math.max(0, usage.inputTokens) + Math.max(0, usage.outputTokens),
  );
  if (total <= 0 && !entry?.limits.neuronsPerMillion) return;
  const provider = providerOf(modelId);
  const dayTtl = entry ? dayTtlSeconds(entry.dayResets) : 86_400;
  const durableAdjustments: DurableCounterAdjustment[] = [];
  if (total > 0) {
    durableAdjustments.push(
      {
        key: getTpmKey(modelId),
        delta: total,
        ttlSeconds: TPM_TTL_SECONDS,
        whenMissing: total,
      },
      {
        key: getTpdKey(modelId),
        delta: total,
        ttlSeconds: dayTtl,
        whenMissing: total,
      },
    );
    mirrorCapacity(
      cacheLayer.incrementBy(getTpmKey(modelId), total, TPM_TTL_SECONDS),
    );
    mirrorCapacity(cacheLayer.incrementBy(getTpdKey(modelId), total, dayTtl));
    if (entry && provider) {
      if (entry.sharedWithProvider.includes("tpm")) {
        durableAdjustments.push({
          key: getProviderKey("tpm", provider),
          delta: total,
          ttlSeconds: TPM_TTL_SECONDS,
          whenMissing: total,
        });
        mirrorCapacity(
          cacheLayer.incrementBy(
            getProviderKey("tpm", provider),
            total,
            TPM_TTL_SECONDS,
          ),
        );
      }
      // Daily tokens are provider-scoped whenever the provider shares any
      // token dimension (Groq's 200K TPD covers all its models).
      if (
        entry.sharedWithProvider.includes("tpd") ||
        entry.sharedWithProvider.includes("tpm")
      ) {
        durableAdjustments.push({
          key: getProviderKey("tpd", provider),
          delta: total,
          ttlSeconds: dayTtl,
          whenMissing: total,
        });
        mirrorCapacity(
          cacheLayer.incrementBy(
            getProviderKey("tpd", provider),
            total,
            dayTtl,
          ),
        );
      }
    }
  }
  if (entry?.limits.neuronsPerMillion) {
    const rates = entry.limits.neuronsPerMillion;
    const neurons =
      (Math.max(0, usage.inputTokens) * rates.input +
        Math.max(0, usage.outputTokens) * rates.output) /
      1_000_000;
    // Preflight estimates arrive as input-only totals; charge those at the
    // higher of the two rates so the pool is never under-counted.
    const charge =
      total > 0 && usage.outputTokens === 0 && usage.inputTokens > 0
        ? (usage.inputTokens * Math.max(rates.input, rates.output)) / 1_000_000
        : neurons;
    if (charge > 0) {
      const chargedNeurons = Math.ceil(charge * 1000);
      durableAdjustments.push({
        key: getNeuronKey(provider || "cloudflare"),
        delta: chargedNeurons,
        ttlSeconds: dayTtl,
        whenMissing: chargedNeurons,
      });
      mirrorCapacity(
        cacheLayer.incrementBy(
          getNeuronKey(provider || "cloudflare"),
          chargedNeurons,
          dayTtl,
        ),
      );
    }
  }
  if (durableAdjustments.length > 0) {
    await recordDurableWrites(durableAdjustments);
  }
}

/**
 * Mark a model as temporarily exhausted.
 *
 * The cooldown is scoped to the limit that tripped: a refusal naming a daily
 * quota cools down until the day boundary; a per-minute limit cools down for
 * a minute only. Pass the raw error when available so the scope is parsed —
 * otherwise a minute cooldown is applied.
 */
export async function markModelExhausted(
  modelId: string,
  error?: unknown,
  options?: { turnAborted?: boolean },
): Promise<void> {
  const entry = accountingEntryFor(modelId);
  const provider = providerOf(modelId);
  const classification =
    error !== undefined
      ? classifyProviderFailure(error, options)
      : {
          cooldown: "minute" as const,
          kind: "unknown" as AiFailureKind,
          markModelDead: false,
        };

  // A cancelled request is caller intent, not provider exhaustion.
  if (classification.kind === "cancelled" || classification.cooldown === "none") {
    // A stale catalog identifier is still an eviction. The direct paths
    // (file importer, embeddings) only call this function, so skipping the
    // dead marker here would make them retry a 404 model indefinitely.
    if (classification.markModelDead) {
      await markModelDead(modelId);
    }
    return;
  }

  // Auth failures are account-wide: skip every model from this provider
  // rather than spending the remaining candidates on the same bad key.
  if (classification.cooldown === "provider") {
    if (provider) {
      await markProviderCooling(provider, PROVIDER_AUTH_COOLDOWN_SECONDS);
    }
    return;
  }

  const scope = classification.cooldown;

  if (scope === "day") {
    const dayTtl = entry ? dayTtlSeconds(entry.dayResets) : 86_400;
    await cacheLayer.set<number>(getRpdKey(modelId), EXHAUSTED_SENTINEL, dayTtl);
    // Cool the model's minute bucket for the day too. Providers whose daily
    // cap is not modelled (NVIDIA publishes no RPD) otherwise ignore the RPD
    // sentinel and stay selectable after a day-level refusal.
    await cacheLayer.set<number>(getRpmKey(modelId), EXHAUSTED_SENTINEL, dayTtl);
    if (provider) {
      await cacheLayer.set<number>(
        getProviderKey("rpd", provider),
        EXHAUSTED_SENTINEL,
        dayTtl,
      );
      // A day-level refusal applies to the provider's shared request bucket
      // for the rest of the day. This also covers providers whose daily cap
      // is not modelled, where poisoning the unused RPD key alone would leave
      // every model selectable.
      if (entry?.sharedWithProvider.includes("rpm")) {
        await cacheLayer.set<number>(
          getProviderKey("rpm", provider),
          EXHAUSTED_SENTINEL,
          dayTtl,
        );
      }
      // Cloudflare's daily quota is the shared neuron pool, not RPD. Poisoning
      // the pool makes every Cloudflare candidate look exhausted until the
      // UTC boundary instead of leaving the pool at its recorded load.
      if (entry?.limits.neuronsPerMillion) {
        await cacheLayer.set<number>(
          getNeuronKey(provider),
          EXHAUSTED_SENTINEL * 1000,
          dayTtl,
        );
      }
    }
    return;
  }

  const sharedTpmProviders = new Set(
    getModelCatalog()
      .filter((e) => e.sharedWithProvider.includes("tpm"))
      .map((e) => providerOf(e.modelId)),
  );
  const sharedRpmProviders = new Set(
    getModelCatalog()
      .filter((e) => e.sharedWithProvider.includes("rpm"))
      .map((e) => providerOf(e.modelId)),
  );
  const providerSharesMinute =
    Boolean(provider) &&
    (sharedTpmProviders.has(provider) || sharedRpmProviders.has(provider));

  const modelsToExhaust = providerSharesMinute
    ? getModelCatalog()
        .filter((m) => m.modelId.startsWith(provider + ":"))
        .map((m) => m.modelId)
    : [modelId];

  await Promise.all(
    modelsToExhaust.map((id) =>
      cacheLayer.set<number>(getRpmKey(id), EXHAUSTED_SENTINEL, RPM_TTL_SECONDS),
    ),
  );
  if (provider && providerSharesMinute) {
    await cacheLayer.set<number>(
      getProviderKey("rpm", provider),
      EXHAUSTED_SENTINEL,
      RPM_TTL_SECONDS,
    );
  }
  if (provider && sharedTpmProviders.has(provider)) {
    await cacheLayer.set<number>(
      getProviderKey("tpm", provider),
      EXHAUSTED_SENTINEL,
      RPM_TTL_SECONDS,
    );
  }
}

/** Remember a dead identifier for hours so every request rediscovers nothing. */
export async function markModelDead(modelId: string): Promise<void> {
  await cacheLayer.set<number>(getDeadKey(modelId), 1, DEAD_MODEL_TTL_SECONDS);
}

export async function isModelDead(modelId: string): Promise<boolean> {
  const value = await cacheLayer.get<number>(getDeadKey(modelId));
  return value !== null && value > 0;
}

/** Cool an entire provider after an account-level failure (bad key, 403). */
export async function markProviderCooling(
  provider: string,
  ttlSeconds = PROVIDER_AUTH_COOLDOWN_SECONDS,
): Promise<void> {
  await cacheLayer.set<number>(
    getProviderCoolKey(provider),
    1,
    Math.max(1, Math.ceil(ttlSeconds)),
  );
}

export async function isProviderCooling(provider: string): Promise<boolean> {
  const value = await cacheLayer.get<number>(getProviderCoolKey(provider));
  return value !== null && value > 0;
}

