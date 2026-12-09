/**
 * Atomic capacity reservation (single durable transaction across every
 * enforced dimension) and the candidate selection entry point built on it.
 */
import "server-only";

import { cacheLayer } from "@/lib/ai/cache-layer";
import {
  adjustDurableCounters,
  reserveDurableCapacity,
  type DurableCounterAdjustment,
} from "@/lib/ai/capacity-store";
import { isAiProviderConfigured } from "@/lib/config/ai";
import {
  CLOUDFLARE_DAILY_NEURON_POOL,
  getModelCatalog,
  getNeuronPoolOverride,
  quotaLimit,
  type ModelEntry,
} from "@/lib/ai/catalog";
import {
  ROUTING_PROFILES,
} from "@/lib/ai/routing-profiles";
import type { CacheReservationCounter } from "@/lib/ai/cache-layer";
import {
  healthPenalty,
  parseHealth,
  pressurePenalty,
} from "./capacity-selector-health";
import {
  accountingEntryFor,
  CAPACITY_THRESHOLD,
  dayTtlSeconds,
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
  RPM_TTL_SECONDS,
  TPM_TTL_SECONDS,
  type AccountingEntry,
} from "./capacity-selector-keys";
import {
  loadRatioFor,
  numberAt,
  readCapacityValues,
  reserveRank,
  type ScoredModel,
  type SelectionCriteria,
} from "./capacity-selector-selection";
import { mirrorCapacity } from "./capacity-selector-usage";
// ---------------------------------------------------------------------------
// Atomic capacity reservation
//
// Selection is a read, so two concurrent turns can both see the last request
// in a bucket. The router reserves before dispatch; the reservation increments
// every enforced dimension in one atomic database transaction
// (`capacity-store.ts`). Redis is an optional dependency, so it can only mirror
// the counters for ranking; it never decides whether a call may dispatch.
// A failed attempt keeps its request count (the provider saw it) but releases
// token capacity unless the failure may already have spent tokens
// (timeout/network/server).
// ---------------------------------------------------------------------------

export type ModelCapacityReservation = {
  modelId: `${string}:${string}`;
  estimatedTokens: number;
  /** Settle with real usage, or keep the conservative estimate when omitted. */
  settle(usage?: { inputTokens: number; outputTokens: number }): Promise<void>;
  /** Release the token hold but keep the request counted. */
  releaseTokens(): Promise<void>;
  /** Undo the whole reservation, e.g. a stale model identifier. */
  rollback(): Promise<void>;
};

type ReservationCounter = CacheReservationCounter & {
  kind: "request" | "tokens" | "neurons";
};

function reservationCountersFor(
  modelId: string,
  entry: AccountingEntry,
  estimatedTokens: number,
): ReservationCounter[] {
  const provider = providerOf(modelId);
  const dayTtl = dayTtlSeconds(entry.dayResets);
  const counters: ReservationCounter[] = [];

  const add = (
    kind: ReservationCounter["kind"],
    key: string,
    limit: number | null,
    amount: number,
    ttlSeconds: number,
  ) => {
    if (!limit) return;
    // A zero estimate is still a modelled bucket: keep the counter so a
    // successful call can settle against real usage. Only positive amounts
    // are sent to the atomic reservation.
    counters.push({
      kind,
      key,
      limit,
      amount: Math.max(0, Math.ceil(amount)),
      ttlSeconds,
    });
  };

  add(
    "request",
    getRpmKey(modelId),
    quotaLimit(entry, "rpm"),
    1,
    RPM_TTL_SECONDS,
  );
  add("request", getRpdKey(modelId), quotaLimit(entry, "rpd"), 1, dayTtl);

  add(
    "tokens",
    getTpmKey(modelId),
    quotaLimit(entry, "tpm"),
    estimatedTokens,
    TPM_TTL_SECONDS,
  );
  add("tokens", getTpdKey(modelId), quotaLimit(entry, "tpd"), estimatedTokens, dayTtl);

  if (provider) {
    if (entry.sharedWithProvider.includes("rpm")) {
      add(
        "request",
        getProviderKey("rpm", provider),
        quotaLimit(entry, "rpm"),
        1,
        RPM_TTL_SECONDS,
      );
    }
    if (entry.sharedWithProvider.includes("rpd")) {
      add(
        "request",
        getProviderKey("rpd", provider),
        quotaLimit(entry, "rpd"),
        1,
        dayTtl,
      );
    }
    if (entry.sharedWithProvider.includes("tpm")) {
      add(
        "tokens",
        getProviderKey("tpm", provider),
        quotaLimit(entry, "tpm"),
        estimatedTokens,
        TPM_TTL_SECONDS,
      );
    }
    if (
      entry.sharedWithProvider.includes("tpd") ||
      entry.sharedWithProvider.includes("tpm")
    ) {
      add(
        "tokens",
        getProviderKey("tpd", provider),
        quotaLimit(entry, "tpd"),
        estimatedTokens,
        dayTtl,
      );
    }
  }

  if (entry.limits.neuronsPerMillion) {
    const rates = entry.limits.neuronsPerMillion;
    const amount = Math.ceil(
      (estimatedTokens * Math.max(rates.input, rates.output)) / 1000,
    );
    add(
      "neurons",
      getNeuronKey(provider || "cloudflare"),
      getNeuronPoolOverride(CLOUDFLARE_DAILY_NEURON_POOL) * 1000,
      amount,
      dayTtl,
    );
  }

  return counters;
}

/**
 * Reserve request + token capacity for one dispatch attempt.
 *
 * Returns `null` when another request already holds the capacity, or when the
 * durable capacity store is unavailable. The caller should skip that candidate
 * without spending an attempt. Redis is updated afterwards only as a
 * best-effort selection mirror.
 */
export async function reserveModelCapacity(
  modelId: `${string}:${string}` | string,
  estimatedTokens = 0,
): Promise<ModelCapacityReservation | null> {
  const entry = accountingEntryFor(modelId);
  if (!entry) return null;

  const estimate = Number.isFinite(estimatedTokens)
    ? Math.max(0, Math.ceil(estimatedTokens))
    : 0;
  const counters = reservationCountersFor(modelId, entry, estimate);
  const heldCounters = counters.filter((counter) => counter.amount > 0);
  const result = await reserveDurableCapacity(
    heldCounters.map((counter) => ({
      key: counter.key,
      limit: counter.limit,
      amount: counter.amount,
      ttlSeconds: counter.ttlSeconds,
    })),
  );
  if (!result.ok) {
    console.warn(
      `[ai-capacity] Reservation refused: model="${modelId}" key="${result.key}"${
        result.unavailable
          ? " (capacity store unavailable; refusing dispatch)"
          : ""
      }`,
    );
    return null;
  }

  // Mirror the hold so selection/ranking sees it. The durable reservation is
  // already committed, so this write is fire-and-forget: a slow or missing
  // cache must not delay dispatch or revoke capacity.
  if (heldCounters.length > 0) {
    mirrorCapacity(
      cacheLayer.reserve(
        heldCounters.map((counter) => ({
          key: counter.key,
          limit: counter.limit,
          amount: counter.amount,
          ttlSeconds: counter.ttlSeconds,
        })),
      ),
    );
  }

  // Reference for window-aware settlement, sampled after the durable
  // reservation returns. The row can only have been created at or before this
  // instant, so a counter with a longer remaining lifetime is provably from a
  // newer window.
  const reservedAt = Date.now();
  const heldForMs = () => Math.max(0, Date.now() - reservedAt);

  let settled = false;
  const tokenCounters = counters.filter((counter) => counter.kind === "tokens");
  const neuronCounters = counters.filter(
    (counter) => counter.kind === "neurons",
  );

  /**
   * Mirror a settlement to the optional cache and collect the durable
   * adjustment. The caller commits all collected adjustments in one
   * transaction so a hold cannot be half-settled.
   */
  const collectAdjustment = (
    adjustments: DurableCounterAdjustment[],
    counter: ReservationCounter,
    delta: number,
    whenMissing: number,
    held: number,
  ) => {
    mirrorCapacity(
      cacheLayer.adjustCounter(
        counter.key,
        delta,
        counter.ttlSeconds,
        whenMissing,
        held,
      ),
    );
    adjustments.push({
      key: counter.key,
      delta,
      ttlSeconds: counter.ttlSeconds,
      whenMissing,
      heldForMs: held,
    });
  };

  const applyUsage = async (
    usage: { inputTokens: number; outputTokens: number },
  ) => {
    const held = heldForMs();
    const adjustments: DurableCounterAdjustment[] = [];
    const actualInput = Math.max(0, usage.inputTokens);
    const actualOutput = Math.max(0, usage.outputTokens);
    const actualTotal = actualInput + actualOutput;
    const tokenDelta = actualTotal - estimate;
    if (tokenDelta !== 0) {
      for (const counter of tokenCounters) {
        collectAdjustment(
          adjustments,
          counter,
          tokenDelta,
          actualTotal,
          held,
        );
      }
    }

    const rates = entry.limits.neuronsPerMillion;
    if (rates && neuronCounters.length > 0) {
      const actualMilli = Math.ceil(
        (actualInput * rates.input + actualOutput * rates.output) / 1000,
      );
      const estimateMilli = neuronCounters.reduce(
        (total, counter) => total + counter.amount,
        0,
      );
      const neuronDelta = actualMilli - estimateMilli;
      if (neuronDelta !== 0) {
        for (const counter of neuronCounters) {
          collectAdjustment(
            adjustments,
            counter,
            neuronDelta,
            actualMilli,
            held,
          );
        }
      }
    }

    if (adjustments.length > 0) {
      await adjustDurableCounters(adjustments);
    }
  };

  return {
    modelId: modelId as `${string}:${string}`,
    estimatedTokens: estimate,
    async settle(usage) {
      if (settled) return;
      // Mark settled before writing: if the write fails, the conservative hold
      // stays counted instead of letting a later release undercount usage.
      settled = true;
      // No usage report: keep the conservative hold rather than pretending
      // the provider spent nothing.
      if (!usage) return;
      await applyUsage(usage);
    },
    async releaseTokens() {
      if (settled) return;
      settled = true;
      const held = heldForMs();
      const adjustments: DurableCounterAdjustment[] = [];
      for (const counter of [...tokenCounters, ...neuronCounters]) {
        if (counter.amount > 0) {
          collectAdjustment(adjustments, counter, -counter.amount, 0, held);
        }
      }
      if (adjustments.length > 0) {
        await adjustDurableCounters(adjustments);
      }
    },
    async rollback() {
      if (settled) return;
      settled = true;
      const held = heldForMs();
      const adjustments: DurableCounterAdjustment[] = [];
      for (const counter of heldCounters) {
        collectAdjustment(adjustments, counter, -counter.amount, 0, held);
      }
      if (adjustments.length > 0) {
        await adjustDurableCounters(adjustments);
      }
    },
  };
}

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

