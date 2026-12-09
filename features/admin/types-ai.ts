/** Admin AI usage, request/error, routing, and security-event types. */
/**
 * Admin console domain types.
 *
 * Row shapes and detail shapes for the admin read queries. Keeps the
 * type surface colocated with the feature so `features/admin/queries.ts`,
 * `features/admin/components/**`, and `features/admin/mutations.ts` can
 * share them without reaching into schemas.
 */

import type {
  AdminAiProviderId,
} from "@/features/admin/constants";

/** Minimal row shape rendered by `AdminUsersTable`. */

/* ── AI ──────────────────────────────────────────────────────────────────── */
/** Aggregate AI usage for one trailing window (24h or 7d). */
export type AdminAiWindowStats = {
  requests: number;
  tokens: number;
  /**
   * Sum of `estimated_cost_cents` over the window — a floor, not the real
   * spend. Unpriced models log NULL, which `sum()` skips; read
   * `unpricedCalls` before presenting this as the true cost.
   */
  estimatedCostCents: number;
  /** Calls whose model had no price entry in the catalog. */
  unpricedCalls: number;
  errors: number;
  cacheHits: number;
  /** Null when no call was recorded in the window. */
  averageLatencyMs: number | null;
};

export type AdminAiProviderBreakdown = {
  provider: string;
  requests: number;
  tokens: number;
  errors: number;
};

export type AdminAiTaskBreakdown = {
  taskType: string;
  requests: number;
  tokens: number;
  errors: number;
};

export type AdminAiSessionBreakdown = {
  status: string;
  count: number;
};

/** Every aggregate the AI overview page renders. */
export type AdminAiOverview = {
  last24h: AdminAiWindowStats;
  last7d: AdminAiWindowStats;
  byProvider: AdminAiProviderBreakdown[];
  byTaskType: AdminAiTaskBreakdown[];
  securityEventsLast7d: number;
  agentSessionsByStatus: AdminAiSessionBreakdown[];
};

/** Minimal row shape rendered by the admin AI requests table. */
export type AdminAiRequestRow = {
  id: string;
  provider: string;
  model: string;
  taskType: string;
  status: string;
  totalTokens: number;
  estimatedCostCents: number | null;
  cacheHit: boolean;
  latencyMs: number;
  errorMessage: string | null;
  businessId: string;
  createdAt: Date;
};

/** Failed `ai_token_logs` row for the AI errors page. */
export type AdminAiErrorRow = {
  id: string;
  provider: string;
  model: string;
  taskType: string;
  /** Provider error string, truncated to 1024 chars. No prompts/responses. */
  errorMessage: string | null;
  createdAt: Date;
};

export type AdminAiSecurityEvent = {
  id: string;
  eventType: string;
  patternMatched: string | null;
  businessId: string | null;
  createdAt: Date;
};

/**
 * Failed fallback attempt or post-failure serving model. Never contains
 * prompts, responses, or raw provider error bodies.
 */
export type AdminAiRoutingEvent = {
  id: string;
  correlationId: string;
  eventType: string;
  taskType: string;
  userId: string | null;
  businessId: string | null;
  provider: string;
  model: string;
  reason: string | null;
  statusCode: number | null;
  latencyMs: number | null;
  attempt: number;
  createdAt: Date;
};

export type AdminAiErrorsResult = {
  items: AdminAiErrorRow[];
  total: number;
};

export type AdminAiProvider = {
  id: AdminAiProviderId;
  label: string;
  /** Whether the provider's credentials are present in env. */
  configured: boolean;
};

export type AdminAiRoutingProfile = {
  name: string;
  needsTools: boolean;
  minQuality: number;
  /** Ordered model ids, first = preferred. */
  order: string[];
  excludedProviders: string[];
  reasoning: string;
};

export type AdminAiProviders = {
  providers: AdminAiProvider[];
  profiles: AdminAiRoutingProfile[];
};

/** Live-capacity row for one catalog model with limits. */
export type AdminAiCapacityEntry = {
  modelId: string;
  loadRatio: number;
  minuteUsage: number;
  dayUsage: number;
  available: boolean;
  quotaExhausted: boolean;
  rpm: number;
  rpd: number;
  tpm: number;
  tpd: number;
  tokenUsage: number;
  dailyTokenUsage: number;
  neuronUsageMilli: number | null;
  neuronPool: number | null;
};

