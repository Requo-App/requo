import "server-only";

import {
  getAiConfig,
  getKnownProviderIds,
  getNeuronPool,
  isAiProviderConfigured,
} from "@/lib/config/ai";
import { hasFullAiCatalogOverride } from "@/lib/config/load";
import { getCustomModelEntry } from "@/lib/ai/custom-provider";
import type { ModelEntry as ConfiguredModelEntry } from "@/lib/config/schema";

/**
 * Unified free-tier model catalog — the single source of truth for model
 * identifiers, free-tier allowances, capabilities, and list pricing.
 *
 * The data now lives in `config/ai.catalog.json` (loaded and validated by
 * `lib/config`). This module is the compatibility surface: it applies the
 * environment quota overrides and the self-hosted `AI_CUSTOM_*` entry, and
 * preserves the historic exports so callers do not change.
 *
 * `getModelCatalog()` is the routing allowlist: every built-in identifier named
 * by a routing profile must match an entry here. A self-hosted deployment may
 * configure additional OpenAI-compatible providers/models through the catalog;
 * Cloud keeps the checked-in defaults verbatim.
 */

/** The quota dimensions the selector can enforce. */
export const QUOTA_DIMENSIONS = ["rpm", "rpd", "tpm", "tpd"] as const;

export type QuotaDimension = (typeof QUOTA_DIMENSIONS)[number];

export type ModelQuotaLimits = Record<QuotaDimension, number> & {
  /** Cloudflare only: neurons per 1M tokens, billed against a daily pool. */
  neuronsPerMillion?: { input: number; output: number };
};

export type ModelEntry = ConfiguredModelEntry;

/**
 * A positive quota ceiling, or `null` when the dimension is not published or
 * not modelled. Zero is deliberately not "unlimited": every caller must skip
 * an unpriced dimension rather than compute a load ratio of zero and pretend
 * the model has infinite headroom.
 */
export function quotaLimit(
  entry: Pick<ModelEntry, "limits">,
  dimension: QuotaDimension,
): number | null {
  const value = entry.limits[dimension];
  return Number.isFinite(value) && value > 0 ? value : null;
}

function envNumber(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
}

function providerOf(modelId: string): string {
  return modelId.split(":")[0] ?? "";
}

/**
 * Environment overrides. Extends the existing `AI_TPM_<PROVIDER>` convention
 * with per-minute request, per-day request and per-day token equivalents,
 * plus dedicated overrides for OpenRouter's daily request cap and
 * Cloudflare's daily neuron pool.
 */
export function getProviderOverride(
  provider: string,
  dimension: "rpm" | "rpd" | "tpm" | "tpd",
  fallback: number,
): number {
  const upper = provider.toUpperCase();
  const primary = envNumber(`AI_${dimension.toUpperCase()}_${upper}`, fallback);
  if (primary !== fallback) return primary;
  if (provider === "openrouter" && dimension === "rpd") {
    const alias = envNumber("OPENROUTER_DAILY_REQUESTS", fallback);
    if (alias !== fallback) return alias;
  }
  const geminiAlias =
    provider === "google"
      ? "gemini"
      : provider === "gemini"
        ? "google"
        : null;
  if (geminiAlias) {
    const alias = envNumber(
      `AI_${dimension.toUpperCase()}_${geminiAlias.toUpperCase()}`,
      fallback,
    );
    if (alias !== fallback) return alias;
  }
  return fallback;
}

export function getNeuronPoolOverride(fallback: number): number {
  const primary = envNumber("AI_NEURONS_CLOUDFLARE_DAILY", fallback);
  if (primary !== fallback) return primary;
  return envNumber("CLOUDFLARE_DAILY_NEURONS", fallback);
}

/** Configured Cloudflare neuron pool (10,000/day in the checked-in defaults). */
export const CLOUDFLARE_DAILY_NEURON_POOL = getNeuronPool();

/**
 * Whether the legacy `AI_CUSTOM_*` entry should be included. It is ignored
 * when a full catalog override is present unless the operator explicitly opts
 * in with `AI_INCLUDE_LEGACY_CUSTOM=true`.
 */
function includeLegacyCustom(): boolean {
  const includeLegacy =
    process.env.AI_INCLUDE_LEGACY_CUSTOM === "1" ||
    process.env.AI_INCLUDE_LEGACY_CUSTOM === "true";
  return !hasFullAiCatalogOverride() || includeLegacy;
}

function withCustomEntry(entries: ModelEntry[]): ModelEntry[] {
  if (!includeLegacyCustom()) return entries;
  const custom = getCustomModelEntry();
  return custom ? [...entries, custom] : entries;
}

/** Catalog with environment overrides applied. */
export function getModelCatalog(): ModelEntry[] {
  return withCustomEntry(getAiConfig().models).map((entry) => {
    const provider = providerOf(entry.modelId);
    return {
      ...entry,
      limits: {
        rpm: getProviderOverride(provider, "rpm", entry.limits.rpm),
        rpd: getProviderOverride(provider, "rpd", entry.limits.rpd),
        tpm: getProviderOverride(provider, "tpm", entry.limits.tpm),
        tpd: getProviderOverride(provider, "tpd", entry.limits.tpd),
        ...(entry.limits.neuronsPerMillion
          ? { neuronsPerMillion: entry.limits.neuronsPerMillion }
          : {}),
      },
    };
  });
}

/** Raw configured catalog (no env overrides). Useful for invariant tests. */
export function getBaseCatalog(): ModelEntry[] {
  return withCustomEntry(getAiConfig().models).map((entry) => ({ ...entry }));
}

export function getCatalogEntry(modelId: string): ModelEntry | undefined {
  return getModelCatalog().find((e) => e.modelId === modelId);
}

/** Cost table derived from the catalog (single source of truth). */
export function getDerivedCostTable(): Record<
  string,
  { inputPerMillion: number; outputPerMillion: number }
> {
  const table: Record<
    string,
    { inputPerMillion: number; outputPerMillion: number }
  > = {};
  for (const entry of getModelCatalog()) {
    table[entry.modelId] = {
      inputPerMillion: entry.costCentsPerMillion.input,
      outputPerMillion: entry.costCentsPerMillion.output,
    };
  }
  return table;
}

/** Model identifiers used by the importer (multimodal extraction). */
export function getExtractionModelIds(): Array<`${string}:${string}`> {
  return getAiConfig().extraction.modelIds;
}

/**
 * Backwards-compatible constant for callers that expect an immutable list.
 * New code should use `getExtractionModelIds()` so config overrides apply.
 */
export const EXTRACTION_MODEL_IDS = getExtractionModelIds();

/** Registry prefixes the runtime knows, derived from configured providers. */
export function getKnownCatalogProviders(): string[] {
  return getKnownProviderIds();
}

/** @deprecated Use `getKnownCatalogProviders()`; kept for legacy callers. */
export const KNOWN_CATALOG_PROVIDERS = getKnownCatalogProviders();

/** Whether a provider prefix is recognized by the runtime configuration. */

/** Whether a configured provider has credentials to serve requests. */
export function isProviderConfigured(provider: string): boolean {
  return isAiProviderConfigured(provider);
}
