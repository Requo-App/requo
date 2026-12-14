/** Atomic capacity reservation for one dispatch attempt. */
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
import {
  accountingEntryFor,
} from "./capacity-selector-keys";
import { mirrorCapacity } from "./capacity-selector-usage";
import {
  reservationCountersFor,
  type ReservationCounter,
} from "./capacity-selector-reserve-counters";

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
