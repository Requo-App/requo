/** Cache layer interface and reservation types. */
import "server-only";
/**
 * One counter in an atomic capacity reservation.
 *
 * `limit` is the provider's ceiling for this bucket. `amount` is the capacity
 * the caller wants to hold. A reservation either increments every counter or
 * none of them; a partial increment would leak quota from a request that was
 * never dispatched.
 */
export type CacheReservationCounter = {
  key: string;
  limit: number;
  amount: number;
  ttlSeconds: number;
};

export type CacheReservationResult =
  | { ok: true; values: number[] }
  | {
      ok: false;
      key: string;
      /**
       * True when the refusal came from an ambiguous transport failure (a
       * Redis timeout), not from a proven limit. The script may have committed
       * after the client gave up; the caller skips the candidate either way and
       * any committed hold expires with its own TTL.
       */
      ambiguous?: boolean;
    };

export interface CacheLayer {
  get<T>(key: string): Promise<T | null>;
  /** Batched read. Preserves input order and returns `null` for misses. */
  getMany<T>(keys: string[]): Promise<Array<T | null>>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  /** Set a value only when the key is absent. Returns false when it existed. */
  setIfAbsent<T>(key: string, value: T, ttlSeconds: number): Promise<boolean>;
  delete(key: string): Promise<void>;
  increment(key: string, ttlSeconds: number): Promise<number>;
  incrementBy(key: string, amount: number, ttlSeconds: number): Promise<number>;
  /**
   * Apply a reservation settlement to a counter.
   *
   * `delta` is applied when the counter still belongs to the hold's window. If
   * the counter expired between reservation and settlement (a request that
   * crosses a minute boundary), `whenMissing` seeds the new window instead of
   * treating the expired hold as present.
   *
   * `heldForMs` is how long ago the hold was taken. It lets the counter detect
   * that the key now present was created *after* this hold's window expired —
   * a newer window that already recorded real usage. A negative `delta` is then
   * dropped instead of erasing that usage, and a positive `delta` charges the
   * full `whenMissing` amount rather than a difference against a hold that no
   * longer exists. Omitting it means "assume the hold's window is current",
   * which is only correct for callers that do not hold across window
   * boundaries.
   */
  adjustCounter(
    key: string,
    delta: number,
    ttlSeconds: number,
    whenMissing: number,
    heldForMs?: number,
  ): Promise<number>;
  /**
   * Atomically check every counter against its limit, then increment all of
   * them. Redis executes this through one Lua script, so concurrent requests
   * cannot both observe the same remaining capacity.
   */
  reserve(counters: CacheReservationCounter[]): Promise<CacheReservationResult>;
}
