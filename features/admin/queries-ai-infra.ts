/** Admin AI infra queries: configured providers/routing profiles and live Redis capacity. */
/**
 * Admin AI queries: AI overview, requests, errors, security/routing events, providers, capacity.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import {
  ADMIN_AI_PROVIDERS,
  ADMIN_AI_PROVIDER_LABELS,
  type AdminAiProviderId,
} from "@/features/admin/constants";
import type {
  AdminAiCapacityEntry,
  AdminAiProvider,
  AdminAiProviders,
  AdminAiRoutingProfile,
} from "@/features/admin/types";

/**
 * Configured providers and routing profiles for `/admin/ai/providers`.
 *
 * No database table backs this — it composes env-driven provider flags
 * with the static routing profiles. Deliberately *not* `"use cache"`d:
 * it is cheap, and a redeploy with new credentials should reflect
 * immediately. Live Redis capacity is separate (`getAdminAiCapacity`).
 */
export const getAdminAiProviders = cache(
  async (): Promise<AdminAiProviders> => {
    await requireAdminUser();

    const { ROUTING_PROFILES } = await import("@/lib/ai/routing-profiles");
    const {
      isGroqConfigured,
      isGeminiConfigured,
      isOpenRouterConfigured,
      isCloudflareAiConfigured,
      isNvidiaNimConfigured,
    } = await import("@/lib/env");
    const { isCustomAiConfigured } = await import("@/lib/ai/custom-provider");

    const configuredById: Record<AdminAiProviderId, boolean> = {
      groq: isGroqConfigured,
      google: isGeminiConfigured,
      openrouter: isOpenRouterConfigured,
      cloudflare: isCloudflareAiConfigured,
      nvidia: isNvidiaNimConfigured,
      custom: isCustomAiConfigured(),
    };

    const providers: AdminAiProvider[] = ADMIN_AI_PROVIDERS.map((id) => ({
      id,
      label: ADMIN_AI_PROVIDER_LABELS[id],
      configured: configuredById[id] ?? false,
    }));

    const profiles: AdminAiRoutingProfile[] = Object.entries(
      ROUTING_PROFILES,
    ).map(([name, profile]) => ({
      name,
      needsTools: profile.needsTools,
      minQuality: profile.minQuality,
      order: [...profile.order],
      excludedProviders: [...profile.excludedProviders],
      reasoning: profile.reasoning,
    }));

    return { providers, profiles };
  },
);

/**
 * Live per-model capacity for `/admin/ai/providers`.
 *
 * Fans out many Redis GETs, so it sits behind its own Suspense boundary
 * plus an explicit opt-in (`?capacity=1`) — never cached, never part of
 * the initial page payload. Dynamic import keeps the capacity selector's
 * module graph out of every other admin query.
 */
export async function getAdminAiCapacity(): Promise<AdminAiCapacityEntry[]> {
  await requireAdminUser();

  const { getCapacitySnapshot } = await import("@/lib/ai/capacity-selector");
  const snapshot = await getCapacitySnapshot();

  return snapshot
    .map((entry) => ({
      modelId: entry.modelId,
      loadRatio: entry.loadRatio,
      minuteUsage: entry.minuteUsage,
      dayUsage: entry.dayUsage,
      available: entry.available,
      quotaExhausted: entry.quotaExhausted,
      rpm: entry.rpm,
      rpd: entry.rpd,
      tpm: entry.tpm,
      tpd: entry.tpd,
      tokenUsage: entry.tokenUsage,
      dailyTokenUsage: entry.dailyTokenUsage,
      neuronUsageMilli: entry.neuronUsageMilli,
      neuronPool: entry.neuronPool,
    }))
    .sort((a, b) => b.loadRatio - a.loadRatio);
}

