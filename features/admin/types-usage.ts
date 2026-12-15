/** Admin usage-report resource catalogues and row types. */
/**
 * Admin console domain types.
 *
 * Row shapes and detail shapes for the admin read queries. Keeps the
 * type surface colocated with the feature so `features/admin/queries.ts`,
 * `features/admin/components/**`, and `features/admin/mutations.ts` can
 * share them without reaching into schemas.
 */

/** Minimal row shape rendered by `AdminUsersTable`. */

/* ── Operations (usage) ──────────────────────────────────────────────────── */

export const ADMIN_USAGE_RESOURCES = [
  "signups",
  "businesses",
  "inquiries",
  "quotes",
  "emails",
  "aiCalls",
] as const;

export type AdminUsageResource = (typeof ADMIN_USAGE_RESOURCES)[number];

/** Resources attributable to a business (for the top-consumers table). */
export const ADMIN_USAGE_BUSINESS_RESOURCES = [
  "inquiries",
  "quotes",
  "emails",
  "aiCalls",
] as const;

export type AdminUsageBusinessResource =
  (typeof ADMIN_USAGE_BUSINESS_RESOURCES)[number];

export type AdminUsageDay = {
  /** `YYYY-MM-DD` (UTC). */
  date: string;
  signups: number;
  businesses: number;
  inquiries: number;
  quotesSent: number;
  emailsSent: number;
  aiCalls: number;
};

export type AdminUsageReport = {
  days: number;
  /** Inclusive UTC range actually queried. */
  from: string;
  to: string;
  series: AdminUsageDay[];
  totals: Record<AdminUsageResource, number>;
  /** Sum of `ai_token_logs.total_tokens` over the range. */
  aiTokens: number;
  /**
   * Spend floor over the range: `sum()` silently skips unpriced models,
   * so pair with `aiUnpricedCalls` whenever it is non-zero.
   */
  aiCostCents: number;
  /** Calls in range with no catalog price (excluded from `aiCostCents`). */
  aiUnpricedCalls: number;
};

export type AdminUsageBusinessRow = {
  businessId: string;
  businessName: string;
  count: number;
};

