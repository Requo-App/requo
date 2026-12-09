/**
 * Capacity selector shared primitives: cache keys and TTLs, UTC/Pacific
 * day-boundary math, provider extraction, and per-model accounting
 * dimensions derived from the catalog.
 */
import "server-only";

import {
  getModelCatalog,
  type ModelEntry,
} from "@/lib/ai/catalog";
import { EMBEDDING_MODEL_ID } from "@/lib/ai/embedding-constants";
import { getCachedDateTimeFormat } from "@/lib/intl-format";
import { getConfig } from "@/lib/config/load";

export type ModelCapacity = {
  /** Registry model ID (e.g., "groq:openai/gpt-oss-120b") */
  modelId: `${string}:${string}`;
  /** Requests per minute limit */
  rpm: number;
  /** Requests per day limit (0 = unlimited) */
  rpd: number;
  tpm: number;
  /** Quality score 1-10 (10 = best). */
  quality: number;
  /** Whether this model supports tool calling reliably */
  toolCapable: boolean;
  reserve?: boolean;
};

// ---------------------------------------------------------------------------
// Cache keys & TTLs
// ---------------------------------------------------------------------------

export const RPM_TTL_SECONDS = 60;
export const TPM_TTL_SECONDS = 60;
export const CAPACITY_THRESHOLD = 0.80; // Pick models under 80% of their limit
/**
 * The hard ceiling. A candidate at or above 100% of any modelled free quota
 * is never returned: the 80% threshold only deprioritizes a model, it does
 * not license reaching or exceeding the quota.
 */
export const QUOTA_CEILING = 1;
export const EXHAUSTED_SENTINEL = 99999;
/** Dead identifiers are remembered for hours, not seconds. */
export const DEAD_MODEL_TTL_SECONDS = 6 * 60 * 60;
/** A rejected credential affects every model on the account. */
export const PROVIDER_AUTH_COOLDOWN_SECONDS = 10 * 60;
/** Success/failure telemetry used only to rank candidates, never to hard-block. */
export const HEALTH_TTL_SECONDS = 60 * 60;

export function getRpmKey(modelId: string): string {
  return `cap:rpm:${modelId}`;
}

export function getRpdKey(modelId: string): string {
  return `cap:rpd:${modelId}`;
}

export function getTpmKey(modelId: string): string {
  return `cap:tpm:${modelId}`;
}

export function getTpdKey(modelId: string): string {
  return `cap:tpd:${modelId}`;
}

export function getProviderKey(
  dimension: "rpm" | "rpd" | "tpm" | "tpd",
  provider: string,
): string {
  return `cap:provider:${dimension}:${provider}`;
}

export function getNeuronKey(provider = "cloudflare"): string {
  return `cap:neurons:${provider}`;
}

export function getDeadKey(modelId: string): string {
  return `cap:dead:${modelId}`;
}

export function getProviderCoolKey(provider: string): string {
  return `cap:provider:cool:${provider}`;
}

export function getHealthKey(modelId: string): string {
  return `cap:health:${modelId}`;
}

function secondsUntilUtcMidnight(now = new Date()): number {
  const next = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + 1,
      0,
      0,
      0,
    ),
  );
  return Math.max(60, Math.ceil((next.getTime() - now.getTime()) / 1000));
}

function secondsUntilPacificMidnight(now = new Date()): number {
  // Next midnight in America/Los_Angeles. Compute by formatting the current
  // Pacific wall-clock time, then converting back. DST-safe: we step forward
  // in Pacific-local days rather than assuming a fixed UTC offset.
  try {
    const pacificFmt = getCachedDateTimeFormat("en-US", {
      timeZone: "America/Los_Angeles",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const parts = Object.fromEntries(
      pacificFmt.formatToParts(now).map((p) => [p.type, p.value]),
    );
    // Pacific-local tomorrow 00:00 ≈ find by adding a day and re-resolving.
    // Approximation: Pacific midnight is 07:00/08:00 UTC; probe both.
    for (const offsetHours of [7, 8]) {
      const candidate = new Date(
        Date.UTC(
          Number(parts.year),
          Number(parts.month) - 1,
          Number(parts.day) + 1,
          offsetHours,
          0,
          0,
        ),
      );
      // Verify the candidate is actually midnight Pacific.
      const check = getCachedDateTimeFormat("en-US", {
        timeZone: "America/Los_Angeles",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(candidate);
      if (check === "00:00" || check === "24:00") {
        // The candidate is always the next Pacific midnight, even when it is
        // less than a minute away. Clamping that window to a full day would
        // silently lock a provider out for ~24 hours.
        return Math.max(
          1,
          Math.ceil((candidate.getTime() - now.getTime()) / 1000),
        );
      }
    }
  } catch {
    // Intl unavailable — fall through to rolling.
  }
  return 86_400;
}

export function dayTtlSeconds(
  dayResets: ModelEntry["dayResets"],
): number {
  switch (dayResets) {
    case "utc-midnight":
      return secondsUntilUtcMidnight();
    case "pacific-midnight":
      return secondsUntilPacificMidnight();
    default:
      return 86_400;
  }
}

export function providerOf(modelId: string): string {
  return modelId.split(":")[0] ?? "";
}

export function catalogEntryFor(modelId: string): ModelEntry | undefined {
  return getModelCatalog().find((e) => e.modelId === modelId);
}

export type AccountingEntry = Pick<
  ModelEntry,
  "dayResets" | "sharedWithProvider" | "limits"
>;

/**
 * Off-catalog identifiers that still consume provider quota. The catalog is
 * the routing allowlist, so embeddings are intentionally not candidates; the
 * drift check lists them separately. They still need the provider's real day
 * boundary when usage is recorded, or an exhausted embedding quota would
 * linger for a rolling day instead of resetting with Gemini's day.
 */
function offCatalogAccounting(): Record<string, AccountingEntry> {
  const { embeddings } = getConfig().ai;
  const id = `${embeddings.providerId}:${embeddings.model}`;
  const entry: AccountingEntry = {
    // The configured default embedding is Gemini, whose free quota resets at
    // Pacific midnight. Custom providers fall back to a rolling day.
    dayResets: embeddings.providerId === "google" ? "pacific-midnight" : "rolling",
    sharedWithProvider: [],
    limits: { rpm: 100, rpd: 1_000, tpm: 0, tpd: 0 },
  };
  return { [EMBEDDING_MODEL_ID]: entry, [id]: entry };
}

export function accountingEntryFor(modelId: string): AccountingEntry | undefined {
  return catalogEntryFor(modelId) ?? offCatalogAccounting()[modelId];
}
