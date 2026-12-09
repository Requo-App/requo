import "server-only";

// ---------------------------------------------------------------------------
// Distributed Cache Layer — Upstash Redis with in-memory fallback
//
// Provides a non-throwing cache interface that persists across serverless cold
// starts via Upstash Redis REST. Falls back to an in-memory Map when Redis is
// unavailable (missing env vars, connection failure, or per-operation timeout).
//
// Behavior:
// - set: dual-write to Redis and in-memory Map
// - get: Redis-first; returns Redis value without touching in-memory map;
//         falls back to in-memory on Redis failure
// - delete: removes from both Redis and in-memory Map
// - increment: Redis-first with in-memory fallback
//
// Classification: this layer is best-effort. It backs caches, duplicate
// suppression, cooldowns, lockout counters, health telemetry, and the
// selection mirror of provider capacity. None of those may be the only guard
// for a hard limit. Correctness-critical limits do not depend on Redis:
// - Monthly AI spend: `reserveUsage` in `lib/ai/usage-limiter.ts`
//   (`ai_usage_events` under a per-business advisory lock)
// - Provider capacity: `lib/ai/capacity-store.ts`
//   (`ai_capacity_counters` under per-key advisory locks)
// - Public action rate limits: `lib/public-action-rate-limit.ts`
//   (`public_action_events`, fail-closed)
// ---------------------------------------------------------------------------
import {
  deleteFromMemory,
  getFromMemory,
  getMemoryEntry,
  setInMemory,
  setInMemoryUntil,
} from "./cache-layer-memory";
import {
  CacheOperationTimeoutError,
  OPERATION_TIMEOUT_MS,
  getRedis,
  withTimeout,
} from "./cache-layer-redis";
import {
  ADJUST_COUNTER_SCRIPT,
  RESERVE_SCRIPT,
  belongsToNewerWindow,
  parseCounterWrite,
} from "./cache-layer-shared";
import type {
  CacheLayer,
  CacheReservationCounter,
  CacheReservationResult,
} from "./cache-layer-types";

export type {
  CacheLayer,
  CacheReservationCounter,
  CacheReservationResult,
} from "./cache-layer-types";
export { belongsToNewerWindow } from "./cache-layer-shared";

// ---------------------------------------------------------------------------
// Cache Layer implementation
// ---------------------------------------------------------------------------

class DistributedCacheLayer implements CacheLayer {
  /**
   * Reads a value from cache. Redis-first; returns Redis value without
   * touching in-memory map. Falls back to in-memory on Redis failure.
   */
  async get<T>(key: string): Promise<T | null> {
    const redis = getRedis();

    if (redis) {
      try {
        const value = await withTimeout(
          redis.get<T>(key),
          OPERATION_TIMEOUT_MS,
        );
        // Return Redis value (even if null) without touching in-memory map
        return value ?? null;
      } catch (error) {
        console.warn(
          "[cache-layer] Redis GET failed, falling back to in-memory:",
          error instanceof Error ? error.message : error,
        );
      }
    }

    // Fallback to in-memory
    return getFromMemory<T>(key);
  }

  /**
   * Reads many values in one Redis round-trip. The capacity selector checks
   * ten dimensions per candidate; doing that one key at a time made routing
   * latency a function of the candidate-chain length.
   */
  async getMany<T>(keys: string[]): Promise<Array<T | null>> {
    if (keys.length === 0) return [];

    const redis = getRedis();

    if (redis) {
      try {
        const values = await withTimeout(
          redis.mget(...keys) as Promise<unknown[] | null>,
          OPERATION_TIMEOUT_MS,
        );
        if (Array.isArray(values)) {
          return keys.map((_, index) => (values[index] ?? null) as T | null);
        }
      } catch (error) {
        console.warn(
          "[cache-layer] Redis MGET failed, falling back to in-memory:",
          error instanceof Error ? error.message : error,
        );
      }
    }

    return keys.map((key) => getFromMemory<T>(key));
  }

  /**
   * Writes a value to cache. Dual-write: Redis + in-memory Map.
   * In-memory write always succeeds; Redis failure is logged but not thrown.
   */
  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    // Always write to in-memory
    setInMemory(key, value, ttlSeconds);

    const redis = getRedis();
    if (redis) {
      try {
        await withTimeout(
          redis.set(key, value, { ex: ttlSeconds }),
          OPERATION_TIMEOUT_MS,
        );
      } catch (error) {
        console.warn(
          "[cache-layer] Redis SET failed, value stored in-memory only:",
          error instanceof Error ? error.message : error,
        );
      }
    }
  }

  /**
   * Sets a value only when the key is absent. Redis `SET NX EX` is atomic,
   * so two concurrent callers cannot both observe "absent" and both write —
   * the get-then-set pattern was a race that let duplicate work through.
   */
  async setIfAbsent<T>(
    key: string,
    value: T,
    ttlSeconds: number,
  ): Promise<boolean> {
    const redis = getRedis();

    if (redis) {
      try {
        const result = await withTimeout(
          redis.set(key, value, { ex: ttlSeconds, nx: true }) as Promise<
            string | null
          >,
          OPERATION_TIMEOUT_MS,
        );

        if (result !== null && result !== undefined) {
          setInMemory(key, value, ttlSeconds);
          return true;
        }

        return false;
      } catch (error) {
        console.warn(
          "[cache-layer] Redis SET NX failed, falling back to in-memory:",
          error instanceof Error ? error.message : error,
        );
      }
    }

    // In-memory fallback: the check and the write happen in one tick, so
    // concurrent callers in the same process cannot both win.
    const existing = getFromMemory<T>(key);
    if (existing !== null) {
      return false;
    }

    setInMemory(key, value, ttlSeconds);
    return true;
  }

  /**
   * Deletes a key from both Redis and in-memory Map.
   */
  async delete(key: string): Promise<void> {
    // Always delete from in-memory
    deleteFromMemory(key);

    const redis = getRedis();
    if (redis) {
      try {
        await withTimeout(redis.del(key), OPERATION_TIMEOUT_MS);
      } catch (error) {
        console.warn(
          "[cache-layer] Redis DEL failed:",
          error instanceof Error ? error.message : error,
        );
      }
    }
  }

  /**
   * Increments a numeric key. Redis-first with in-memory fallback.
   * Sets TTL on first increment (when key doesn't exist yet).
   */
  async increment(key: string, ttlSeconds: number): Promise<number> {
    const redis = getRedis();

    if (redis) {
      try {
        const result = await withTimeout(
          (async () => {
            const newValue = await redis.incr(key);
            // Set TTL only on first increment (value becomes 1)
            if (newValue === 1) {
              await redis.expire(key, ttlSeconds);
            }
            return newValue;
          })(),
          OPERATION_TIMEOUT_MS,
        );

        // Sync to in-memory
        setInMemory(key, result, ttlSeconds);
        return result;
      } catch (error) {
        console.warn(
          "[cache-layer] Redis INCR failed, falling back to in-memory:",
          error instanceof Error ? error.message : error,
        );
      }
    }

    // In-memory fallback for increment. Preserve an existing window's expiry:
    // only the first increment of a window starts its clock, matching Redis.
    const entry = getMemoryEntry(key);
    const current =
      typeof entry?.value === "number" && Number.isFinite(entry.value)
        ? entry.value
        : 0;
    const newValue = current + 1;
    setInMemoryUntil(
      key,
      newValue,
      entry ? entry.expiresAt : Date.now() + ttlSeconds * 1000,
    );
    return newValue;
  }
  /**
   * Increments a numeric key by a specified amount. Redis-first with in-memory fallback.
   * Sets TTL on first increment (when key didn't exist before, i.e., result equals amount).
   */
  async incrementBy(key: string, amount: number, ttlSeconds: number): Promise<number> {
    const redis = getRedis();

    if (redis) {
      try {
        const result = await withTimeout(
          (async () => {
            const newValue = await redis.incrby(key, amount);
            // Set TTL only on first increment (value equals the amount we just added)
            if (newValue === amount) {
              await redis.expire(key, ttlSeconds);
            }
            return newValue;
          })(),
          OPERATION_TIMEOUT_MS,
        );

        // Sync to in-memory
        setInMemory(key, result, ttlSeconds);
        return result;
      } catch (error) {
        console.warn(
          "[cache-layer] Redis INCRBY failed, falling back to in-memory:",
          error instanceof Error ? error.message : error,
        );
      }
    }

    // In-memory fallback for incrementBy. Preserve an existing window's expiry:
    // only the first increment of a window starts its clock, matching Redis.
    const entry = getMemoryEntry(key);
    const current =
      typeof entry?.value === "number" && Number.isFinite(entry.value)
        ? entry.value
        : 0;
    const newValue = current + amount;
    setInMemoryUntil(
      key,
      newValue,
      entry ? entry.expiresAt : Date.now() + ttlSeconds * 1000,
    );
    return newValue;
  }

  async adjustCounter(
    key: string,
    delta: number,
    ttlSeconds: number,
    whenMissing: number,
    heldForMs = 0,
  ): Promise<number> {
    const seed = Math.max(0, Math.ceil(whenMissing));
    const held = Number.isFinite(heldForMs) ? Math.max(0, heldForMs) : 0;
    const redis = getRedis();

    if (redis) {
      try {
        const raw = await withTimeout(
          redis.eval(ADJUST_COUNTER_SCRIPT, [key], [
            String(delta),
            String(ttlSeconds),
            String(seed),
            String(Math.ceil(held)),
          ]),
          OPERATION_TIMEOUT_MS,
        );
        const parsed = parseCounterWrite(raw);
        if (parsed) {
          if (parsed.applied) setInMemory(key, parsed.value, ttlSeconds);
          return parsed.value;
        }
        throw new Error("Unexpected counter adjustment response");
      } catch (error) {
        console.warn(
          "[cache-layer] Redis ADJUST failed, falling back to in-memory:",
          error instanceof Error ? error.message : error,
        );
      }
    }

    const entry = getMemoryEntry(key);
    const maxRemainingMs = ttlSeconds * 1000 - held;

    if (entry) {
      const current =
        typeof entry.value === "number" && Number.isFinite(entry.value)
          ? entry.value
          : 0;

      if (
        belongsToNewerWindow(entry.expiresAt - Date.now(), maxRemainingMs)
      ) {
        if (delta > 0 && seed > 0) {
          const next = current + seed;
          setInMemoryUntil(key, next, entry.expiresAt);
          return next;
        }
        return current;
      }

      const next = Math.max(0, current + delta);
      setInMemoryUntil(key, next, entry.expiresAt);
      return next;
    }

    if (seed > 0) {
      setInMemory(key, seed, ttlSeconds);
    }
    return seed;
  }

  /**
   * All-or-nothing counter reservation.
   *
   * The Redis path is one Lua script: it reads every counter, refuses if any
   * bucket would exceed its limit, and only then increments. The in-memory
   * path performs the same check and increment in one synchronous tick, which
   * is atomic within a process. When Redis is unavailable the fallback is
   * process-local; cross-instance overrun is then limited to the fallback
   * window and documented in `docs/setup/ai-provider-limits.md`.
   */
  async reserve(
    counters: CacheReservationCounter[],
  ): Promise<CacheReservationResult> {
    if (counters.length === 0) return { ok: true, values: [] };

    const keys = counters.map((counter) => counter.key);
    const args = counters.flatMap((counter) => [
      String(counter.limit),
      String(counter.amount),
      String(counter.ttlSeconds),
    ]);
    const redis = getRedis();

    if (redis) {
      try {
        const raw = await withTimeout(
          redis.eval(RESERVE_SCRIPT, keys, args),
          OPERATION_TIMEOUT_MS,
        );
        const result = Array.isArray(raw) ? raw.map(Number) : [];
        if (result[0] === 1) {
          const values = result.slice(1);
          counters.forEach((counter, index) => {
            setInMemory(counter.key, values[index] ?? 0, counter.ttlSeconds);
          });
          return { ok: true, values };
        }
        if (result[0] === 0) {
          return { ok: false, key: keys[Number(result[1] ?? 0) - 1] ?? keys[0] };
        }
        throw new Error("Unexpected reservation response");
      } catch (error) {
        if (error instanceof CacheOperationTimeoutError) {
          // The script may have committed after the client gave up. Refuse the
          // reservation instead of opening a second, unaccounted hold: the
          // candidate is skipped and any committed hold expires with its own
          // TTL. An independent in-process reservation here would let a
          // request dispatch with no record of the Redis hold it left behind.
          console.warn(
            `[cache-layer] Redis RESERVE timed out; treating the hold as possibly committed: ${error.message}`,
          );
          return { ok: false, key: keys[0], ambiguous: true };
        }
        console.warn(
          "[cache-layer] Redis RESERVE failed, falling back to in-memory:",
          error instanceof Error ? error.message : error,
        );
      }
    }

    // In-memory fallback: validate every bucket before mutating any of them.
    for (const counter of counters) {
      const current = getFromMemory<number>(counter.key) ?? 0;
      if (current + counter.amount > counter.limit) {
        return { ok: false, key: counter.key };
      }
    }

    const values: number[] = [];
    for (const counter of counters) {
      const entry = getMemoryEntry(counter.key);
      const current =
        typeof entry?.value === "number" && Number.isFinite(entry.value)
          ? entry.value
          : 0;
      const next = current + counter.amount;
      // Preserve the window's expiry: only the first increment of a window
      // starts its clock, matching what the Redis script's EXPIRE does.
      setInMemoryUntil(
        counter.key,
        next,
        entry ? entry.expiresAt : Date.now() + counter.ttlSeconds * 1000,
      );
      values.push(next);
    }
    return { ok: true, values };
  }
}

// ---------------------------------------------------------------------------
// Singleton export
// ---------------------------------------------------------------------------

export const cacheLayer: CacheLayer = new DistributedCacheLayer();

