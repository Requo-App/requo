import "server-only";

import { getConfig } from "./load";
import type { AiConfig, AiProvider } from "./schema";

export function getAiConfig(): AiConfig {
  return getConfig().ai;
}

export function getAiProviders(): AiProvider[] {
  return getConfig().ai.providers.filter((provider) => provider.enabled);
}

export function getProviderById(id: string): AiProvider | undefined {
  return getAiProviders().find((provider) => provider.id === id);
}

/** Registry prefixes derived from configured providers. */
export function getKnownProviderIds(): string[] {
  return getAiProviders().map((provider) => provider.id);
}

function builtinProviderConfigured(provider: AiProvider): boolean {
  switch (provider.id) {
    case "groq":
      return Boolean(process.env.GROQ_API_KEY);
    case "google":
      return Boolean(process.env.GEMINI_API_KEY);
    case "cloudflare":
      return Boolean(
        process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN,
      );
    case "nvidia":
      return Boolean(process.env.NVIDIA_NIM_API_KEY);
    case "openrouter":
      return Boolean(process.env.OPENROUTER_API_KEY);
    case "custom":
      return Boolean(
        getConfig().deploymentMode === "self-hosted" &&
          process.env.AI_CUSTOM_BASE_URL &&
          process.env.AI_CUSTOM_MODEL,
      );
    default:
      return provider.apiKeyEnv
        ? Boolean(process.env[provider.apiKeyEnv])
        : true;
  }
}

/** Whether a configured provider has the credentials it needs to serve requests. */
export function isAiProviderConfigured(id: string): boolean {
  const provider = getProviderById(id);
  if (!provider || !provider.enabled) return false;
  return builtinProviderConfigured(provider);
}

/** True when at least one provider can serve requests. */
export function isAiConfigured(): boolean {
  return getAiProviders().some((provider) => isAiProviderConfigured(provider.id));
}

export function getRoutingProfiles() {
  return getConfig().ai.routing;
}

export function getEmbeddingsConfig() {
  return getConfig().ai.embeddings;
}

export function getExtractionModelIds(): Array<`${string}:${string}`> {
  return [...getConfig().ai.extraction.modelIds];
}

export function getNeuronPool(): number {
  return getConfig().ai.neuronPool;
}
