import "server-only";

import { createGroq } from "@ai-sdk/groq";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createProviderRegistry } from "ai";

import { getAiProviders, isAiProviderConfigured } from "@/lib/config/ai";
import type { AiProvider } from "@/lib/config/schema";

// ---------------------------------------------------------------------------
// AI Provider Registry — Vercel AI SDK
//
// Providers are built from resolved configuration (`config/ai.catalog.json`
// plus overrides). Built-in SDK adapters are selected by provider kind;
// `openai-compatible` covers OpenAI, Ollama, vLLM, LiteLLM, gateways, and
// Cloudflare Workers AI. Legacy named exports (`groq`, `google`, ...) are kept
// for callers that need a specific adapter instance.
// ---------------------------------------------------------------------------

type AnyProvider = ReturnType<typeof createGroq> | ReturnType<typeof createOpenAICompatible> | ReturnType<typeof createGoogleGenerativeAI> | ReturnType<typeof createOpenRouter>;

function readApiKey(provider: AiProvider): string | undefined {
  if (!provider.apiKeyEnv) return undefined;
  const value = process.env[provider.apiKeyEnv]?.trim();
  return value || undefined;
}

function resolveHeaders(provider: AiProvider): Record<string, string> {
  const headers: Record<string, string> = { ...(provider.headers ?? {}) };
  // Built-in adapters keep their historical Authorization header construction.
  if (provider.id === "cloudflare") {
    const token = process.env.CLOUDFLARE_API_TOKEN;
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  if (provider.id === "nvidia") {
    const token = process.env.NVIDIA_NIM_API_KEY;
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function resolveBaseUrl(provider: AiProvider): string | undefined {
  if (provider.baseUrl) return provider.baseUrl;
  // Legacy AI_CUSTOM_* simple mode supplies the endpoint via env.
  if (provider.id === "custom") {
    const base = process.env.AI_CUSTOM_BASE_URL?.trim();
    if (base) return base;
  }
  // Historical built-in Cloudflare URL (Account ID is supplied via env).
  if (provider.id === "cloudflare") {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    if (accountId) {
      return `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`;
    }
  }
  return undefined;
}

function buildAdapter(provider: AiProvider): AnyProvider | null {
  const apiKey = readApiKey(provider);
  switch (provider.kind) {
    case "groq":
      return apiKey ? createGroq({ apiKey }) : null;
    case "google":
      return apiKey ? createGoogleGenerativeAI({ apiKey }) : null;
    case "openrouter":
      return apiKey ? createOpenRouter({ apiKey }) : null;
    case "openai-compatible": {
      const baseURL = resolveBaseUrl(provider);
      if (!baseURL) return null;
      const headers = resolveHeaders(provider);
      return createOpenAICompatible({
        name: provider.id,
        baseURL,
        ...(apiKey ? { apiKey } : {}),
        ...(Object.keys(headers).length > 0 ? { headers } : {}),
      });
    }
    case "cloudflare": {
      const baseURL = resolveBaseUrl(provider);
      if (!baseURL) return null;
      const headers = resolveHeaders(provider);
      return createOpenAICompatible({
        name: provider.id,
        baseURL,
        ...(headers.Authorization ? { headers } : {}),
      });
    }
    default:
      return null;
  }
}

const adapters = new Map<string, AnyProvider>();
for (const provider of getAiProviders()) {
  if (isAiProviderConfigured(provider.id)) {
    const adapter = buildAdapter(provider);
    if (adapter) adapters.set(provider.id, adapter);
  }
}

function buildRegistry() {
  const providers: Record<string, AnyProvider> = {};
  for (const [id, adapter] of adapters) {
    providers[id] = adapter;
  }
  return createProviderRegistry(providers);
}

export const registry = buildRegistry();

// Legacy named exports — resolved from configuration by id.
export const groq = adapters.get("groq") ?? null;
export const google = adapters.get("google") ?? null;
export const openrouter = adapters.get("openrouter") ?? null;
export const cloudflare = adapters.get("cloudflare") ?? null;
export const nvidia = adapters.get("nvidia") ?? null;
export const custom = adapters.get("custom") ?? null;

/** Returns true if at least one AI provider is configured. */
export function isAiConfigured(): boolean {
  return adapters.size > 0;
}

/** Returns the ids of all registered (configured) providers. */
