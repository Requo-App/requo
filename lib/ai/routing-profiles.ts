import "server-only";

import { getRoutingProfiles } from "@/lib/config/ai";
import { hasFullAiCatalogOverride } from "@/lib/config/load";
import { getCustomModelEntry } from "@/lib/ai/custom-provider";

/**
 * Routing profiles — one per kind of work.
 *
 * Each surface declares which kind of work it is doing; the provider order
 * for each kind is data, loaded and validated by `lib/config`. A self-hosted
 * custom OpenAI-compatible model is prepended to every chat/completion
 * profile when operating in simple (`AI_CUSTOM_*`) mode. Extraction is
 * intentionally excluded from that prepend.
 */

export type AiRoutingProfile =
  | "assistant_chat"
  | "agent_chat"
  | "quote_draft"
  | "quote_improvement"
  | "short_text"
  | "extraction";

export type RoutingProfileDefinition = {
  needsTools: boolean;
  minQuality: number;
  order: Array<`${string}:${string}`>;
  excludedProviders: string[];
  reasoning: string;
};

function includeLegacyCustom(): boolean {
  const includeLegacy =
    process.env.AI_INCLUDE_LEGACY_CUSTOM === "1" ||
    process.env.AI_INCLUDE_LEGACY_CUSTOM === "true";
  return !hasFullAiCatalogOverride() || includeLegacy;
}

const customModelId = includeLegacyCustom()
  ? (getCustomModelEntry()?.modelId ?? null)
  : null;

function withCustom(
  order: Array<`${string}:${string}`>,
): Array<`${string}:${string}`> {
  return customModelId && !order.includes(customModelId)
    ? [customModelId, ...order]
    : order;
}

/** Profiles from resolved configuration, with the legacy custom model prepended. */
export function getRoutingProfilesResolved(): Record<
  AiRoutingProfile,
  RoutingProfileDefinition
> {
  const configured = getRoutingProfiles();
  const result = {} as Record<AiRoutingProfile, RoutingProfileDefinition>;
  for (const [name, def] of Object.entries(configured)) {
    const profile = name as AiRoutingProfile;
    result[profile] = {
      ...def,
      order: profile === "extraction" ? def.order : withCustom(def.order),
    } as RoutingProfileDefinition;
  }
  return result;
}

/**
 * Backwards-compatible constant snapshot. Callers that need live configuration
 * should use `getRoutingProfilesResolved()`.
 */
export const ROUTING_PROFILES: Record<
  AiRoutingProfile,
  RoutingProfileDefinition
> = getRoutingProfilesResolved();

/** Map legacy AI task types onto routing profiles. */
export function profileForTaskType(taskType: string): AiRoutingProfile {
  switch (taskType) {
    case "assistant_message":
      return "assistant_chat";
    case "agent_conversation":
      return "agent_chat";
    case "quote_draft":
      return "quote_draft";
    case "quote_improvement":
      return "quote_improvement";
    default:
      return "short_text";
  }
}
