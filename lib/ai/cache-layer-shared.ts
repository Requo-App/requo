/** Window-boundary settlement helpers and Lua scripts for the cache layer counters. */
import "server-only";
// Day TTLs are rounded to whole seconds per request. Reservations sharing a
// day key can therefore disagree about its expiry by up to one second.
export const WINDOW_TTL_SKEW_MS = 1_000;

/**
 * The hold's key can have at most `ttl − heldForMs` left to live, plus the
 * day-TTL rounding allowance. A longer lifetime means the key was recreated
 * after this hold's window expired and belongs to a newer window.
 *
 * Shared with the durable capacity store so both implementations settle a
 * hold across a window boundary the same way.
 */
export function belongsToNewerWindow(
  remainingTtlMs: number,
  maxRemainingTtlMs: number,
): boolean {
  return remainingTtlMs > maxRemainingTtlMs + WINDOW_TTL_SKEW_MS;
}

/** Parse the `{applied, value}` shape the adjustment script returns. */
export function parseCounterWrite(
  raw: unknown,
): { applied: boolean; value: number } | null {
  if (!Array.isArray(raw) || raw.length < 2) return null;
  const value = Number(raw[1]);
  if (!Number.isFinite(value)) return null;
  return { applied: Number(raw[0]) === 1, value };
}

/**
 * Counter settlement script.
 *
 * ARGV: `delta`, `ttlSeconds`, `seed`, `heldForMs`.
 *
 * A missing key means the hold expired with its window. Seed the new window
 * (0 for a release, actual usage for a successful request) rather than
 * decrementing an absent counter into a negative value. Existing counters keep
 * their TTL; a negative result is clamped to zero.
 *
 * A key can also still exist while belonging to a *newer* window: the hold's
 * window expired, and another request recreated the counter. The hold's key can
 * have at most `ttl − heldForMs` left to live, plus one second of day-TTL
 * rounding skew, so a longer TTL proves the key was recreated. In that case
 * a negative delta must not subtract from usage recorded in the new window,
 * and a positive delta charges the full `seed`
 * instead of a difference against a hold that no longer exists.
 *
 * Returns `{applied, value}` so the caller knows whether the counter changed.
 */
export const ADJUST_COUNTER_SCRIPT = `
local current = redis.call("GET", KEYS[1])
local delta = tonumber(ARGV[1])
local ttl = tonumber(ARGV[2])
local seed = tonumber(ARGV[3])
local heldForMs = tonumber(ARGV[4]) or 0
if not current then
  if seed > 0 then
    redis.call("SET", KEYS[1], seed, "EX", ttl)
  end
  return {1, seed}
end
local value = tonumber(current) or 0
local maxRemaining = ttl * 1000 - heldForMs
local remaining = redis.call("PTTL", KEYS[1])
if remaining < 0 or remaining > maxRemaining + ${WINDOW_TTL_SKEW_MS} then
  if delta > 0 and seed > 0 then
    redis.call("INCRBY", KEYS[1], seed)
    return {1, value + seed}
  end
  return {0, value}
end
local next = redis.call("INCRBY", KEYS[1], delta)
if next < 0 then
  redis.call("SET", KEYS[1], 0, "KEEPTTL")
  return {1, 0}
end
return {1, next}
`;

/**
 * Atomic reservation script. ARGV is a flat triple per key:
 * `limit`, `amount`, `ttlSeconds`.
 *
 * Return shape is deliberately small: `{1, ...values}` on success and
 * `{0, failedIndex}` on refusal. Upstash returns Lua arrays as JS arrays.
 */
export const RESERVE_SCRIPT = `
local values = {}
for i = 1, #KEYS do
  local base = (i - 1) * 3
  local limit = tonumber(ARGV[base + 1])
  local amount = tonumber(ARGV[base + 2])
  local current = tonumber(redis.call("GET", KEYS[i])) or 0
  if limit >= 0 and current + amount > limit then
    return {0, i}
  end
end
for i = 1, #KEYS do
  local base = (i - 1) * 3
  local amount = tonumber(ARGV[base + 2])
  local ttl = tonumber(ARGV[base + 3])
  local next = redis.call("INCRBY", KEYS[i], amount)
  if next == amount then
    redis.call("EXPIRE", KEYS[i], ttl)
  end
  table.insert(values, next)
end
return {1, unpack(values)}
`;

