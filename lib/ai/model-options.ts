import { getAiProviders } from "@/lib/config/ai";
import { getModelCatalog } from "@/lib/ai/catalog";

/**
 * Legacy built-in provider names. New code should use `AiProviderId` (string)
 * and the config-derived helpers below; this union is kept so existing callers
 * that import `AiProviderName` continue to type-check.
 */
export const aiProviderNames = [
  "groq",
  "gemini",
  "cloudflare",
  "nvidia",
  "openrouter",
  "custom",
] as const;

export type AiProviderName = (typeof aiProviderNames)[number];
/** Provider ids are now configuration-driven; any lowercase id is valid. */
export type AiProviderId = string;

export const aiQualityTiers = ["balanced", "cheap", "best"] as const;
export type AiQualityTier = (typeof aiQualityTiers)[number];

/** Provider/model options derived from the configured catalog. */
function modelsForProvider(provider: string): string[] {
  // `gemini` is the historical display name for the `google` registry prefix.
  const prefix = provider === "gemini" ? "google" : provider;
  try {
    return getModelCatalog()
      .filter((e) => e.modelId.startsWith(`${prefix}:`))
      .sort((a, b) => b.quality - a.quality)
      .map((e) => e.modelId.slice(prefix.length + 1));
  } catch {
    return [];
  }
}

/** All configured provider ids (display names), including custom ones. */
export function getConfiguredProviderNames(): string[] {
  try {
    return getAiProviders().map((provider) =>
      provider.id === "google" ? "gemini" : provider.id,
    );
  } catch {
    return [...aiProviderNames];
  }
}

function buildProviderModels(): Record<string, Record<AiQualityTier, string[]>> {
  const out: Record<string, Record<AiQualityTier, string[]>> = {};
  for (const provider of getConfiguredProviderNames()) {
    const models = modelsForProvider(provider);
    out[provider] = {
      balanced: [...models],
      cheap: [...models],
      best: [...models],
    };
  }
  return out;
}

export const aiProviderModels: Record<
  string,
  Record<AiQualityTier, string[]>
> = buildProviderModels();

export function getModelsForProvider(
  provider: string,
  tier: AiQualityTier = "balanced",
): string[] {
  const live = modelsForProvider(provider);
  if (live.length > 0) return live;
  return aiProviderModels[provider]?.[tier] ?? aiProviderModels[provider]?.balanced ?? [];
}

/** Runtime guard for provider names, including configured custom providers. */

