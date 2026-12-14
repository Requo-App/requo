/**
 * Health telemetry: rolling success/failure records used only to rank
 * candidates (a ranking signal, never a circuit breaker).
 */
import "server-only";

import { cacheLayer } from "@/lib/ai/cache-layer";
import {
  type AiFailureKind,
} from "@/lib/ai/errors";
import {
  getHealthKey,
  HEALTH_TTL_SECONDS,
} from "./capacity-selector-keys";
// ---------------------------------------------------------------------------
// Health telemetry
//
// Health is a ranking signal, not a circuit breaker. A candidate is never
// removed from the chain because its success rate dipped; a cooldown or an
// exhausted quota is the only hard block. This keeps the fallback chain
// resilient to a bad minute without permanently benching a provider.
// ---------------------------------------------------------------------------

export type ModelHealth = {
  successes: number;
  failures: number;
  consecutiveFailures: number;
  /** Exponential moving average of successful-call latency. */
  latencyEwmaMs: number;
  lastFailureKind?: AiFailureKind;
  updatedAt: number;
};

const EMPTY_HEALTH: ModelHealth = {
  successes: 0,
  failures: 0,
  consecutiveFailures: 0,
  latencyEwmaMs: 0,
  updatedAt: 0,
};

export function parseHealth(raw: unknown): ModelHealth {
  if (!raw || typeof raw !== "object") return { ...EMPTY_HEALTH };
  const value = raw as Partial<ModelHealth>;
  return {
    successes: Number.isFinite(value.successes) ? Math.max(0, value.successes ?? 0) : 0,
    failures: Number.isFinite(value.failures) ? Math.max(0, value.failures ?? 0) : 0,
    consecutiveFailures: Number.isFinite(value.consecutiveFailures)
      ? Math.max(0, value.consecutiveFailures ?? 0)
      : 0,
    latencyEwmaMs: Number.isFinite(value.latencyEwmaMs)
      ? Math.max(0, value.latencyEwmaMs ?? 0)
      : 0,
    lastFailureKind: value.lastFailureKind,
    updatedAt: Number.isFinite(value.updatedAt)
      ? (value.updatedAt ?? 0)
      : 0,
  };
}

async function readHealth(modelId: string): Promise<ModelHealth> {
  try {
    return parseHealth(await cacheLayer.get<ModelHealth>(getHealthKey(modelId)));
  } catch {
    return { ...EMPTY_HEALTH };
  }
}

async function writeHealth(modelId: string, health: ModelHealth): Promise<void> {
  try {
    await cacheLayer.set<ModelHealth>(
      getHealthKey(modelId),
      { ...health, updatedAt: Date.now() },
      HEALTH_TTL_SECONDS,
    );
  } catch {
    // Telemetry must never fail a turn.
  }
}

/** Record a completed attempt; latency is the time to completion. */
export async function recordModelSuccess(
  modelId: string,
  latencyMs: number,
): Promise<void> {
  const health = await readHealth(modelId);
  const sample = Math.max(1, Math.min(120_000, Math.round(latencyMs)));
  const latencyEwmaMs =
    health.latencyEwmaMs > 0
      ? Math.round(health.latencyEwmaMs * 0.7 + sample * 0.3)
      : sample;
  await writeHealth(modelId, {
    ...health,
    successes: health.successes + 1,
    consecutiveFailures: 0,
    latencyEwmaMs,
  });
}

/** Record a failed attempt and its classification for later ranking. */
export async function recordModelFailure(
  modelId: string,
  kind: AiFailureKind,
): Promise<void> {
  const health = await readHealth(modelId);
  await writeHealth(modelId, {
    ...health,
    failures: health.failures + 1,
    consecutiveFailures: health.consecutiveFailures + 1,
    lastFailureKind: kind,
  });
}

/**
 * Ranking penalty from observed behaviour. Small on purpose: the routing
 * profile still expresses product intent, and health only breaks ties or
 * demotes a candidate that has repeatedly failed or become noticeably slow.
 */
export function healthPenalty(health: ModelHealth | undefined): number {
  if (!health) return 0;
  const attempts = health.successes + health.failures;
  let penalty = 0;

  if (health.consecutiveFailures >= 3) penalty += 6;
  else if (health.consecutiveFailures === 2) penalty += 3;

  if (attempts >= 3 && health.failures / attempts >= 0.5) penalty += 3;

  if (health.latencyEwmaMs >= 12_000) penalty += 2;
  else if (health.latencyEwmaMs >= 6_000) penalty += 1;

  return penalty;
}

/**
 * Quota-efficiency penalty: a candidate already at 70% of a modelled bucket
 * is a worse use of the remaining free allowance than one at 10%, even when
 * the profile lists it first.
 */
export function pressurePenalty(loadRatio: number): number {
  if (loadRatio >= 0.9) return 3;
  if (loadRatio >= 0.7) return 2;
  if (loadRatio >= 0.5) return 1;
  return 0;
}

