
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

export const aiQualityTiers = ["balanced", "cheap", "best"] as const;
export type AiQualityTier = (typeof aiQualityTiers)[number];

