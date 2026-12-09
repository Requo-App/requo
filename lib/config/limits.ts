import "server-only";

import { getConfig } from "./load";
import type { LimitsConfig, UsageLimitKey } from "./schema";
import type { PlanTier } from "../plans/plans";

export function getLimits(): LimitsConfig {
  return getConfig().limits;
}

export function getEntitlementPolicy(): LimitsConfig["entitlementPolicy"] {
  return getLimits().entitlementPolicy;
}

/**
 * Returns the configured usage limit for a plan/key, or `null` for unlimited.
 * This is the single source of truth for plan quotas; `lib/plans/usage-limits.ts`
 * delegates to it so existing callers keep working.
 */

export function getPlanLimits(plan: PlanTier): Record<UsageLimitKey, number | null> {
  return { ...getLimits().tiers[plan] };
}

/**
 * Months of analytics history the plan may browse (`null` = all time).
 * Server callers pass this into `resolveAnalyticsWindow`; the window module
 * itself stays client-safe and takes the cap as a parameter.
 */
export function getAnalyticsHistoryMonths(plan: PlanTier): number | null {
  return getLimits().analyticsHistoryMonths[plan];
}

/** Quote reminder day thresholds (follow-up due / expiring soon). */
export function getQuoteReminderDays(): LimitsConfig["quoteReminderDays"] {
  return getLimits().quoteReminderDays;
}
