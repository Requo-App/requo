/**
 * Client-safe runtime store for plan limits.
 *
 * The server initializes it from resolved configuration (`lib/config`) and a
 * client provider re-applies the same values in the browser. Keeping this
 * module free of `server-only` lets existing client callers of `getUsageLimit`
 * keep working without importing the config loader.
 */
import type { UsageLimitKey } from "./usage-limits";
import type { PlanTier } from "./plans";

export type UsageLimitsByTier = Record<
  PlanTier,
  Record<UsageLimitKey, number | null>
>;

let current: UsageLimitsByTier | null = null;

export function setUsageLimits(limits: UsageLimitsByTier): void {
  current = limits;
}

export function getUsageLimitsStore(): UsageLimitsByTier | null {
  return current;
}
