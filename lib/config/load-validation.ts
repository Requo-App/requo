/** Configuration validation: secret-leak guard, CSP origins, cross-references. */
import "server-only";

import { ConfigError, isRecord } from "./load-read";
import type { AppConfig } from "./schema";
export const SECRET_KEY = /(apiKey|password|secret|token|privateKey)/i;

export function assertNoSecrets(value: unknown, path = "config"): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoSecrets(item, `${path}[${index}]`));
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, item] of Object.entries(value)) {
    if (
      SECRET_KEY.test(key) &&
      key !== "apiKeyEnv" &&
      typeof item === "string" &&
      item.length > 0
    ) {
      throw new ConfigError(
        `${path}.${key} looks like a secret. Put secrets in environment variables and reference them by name (apiKeyEnv).`,
      );
    }
    assertNoSecrets(item, `${path}.${key}`);
  }
}

export const CSP_SCRIPT_PATTERN = /^https:\/\/[^\s]+$/;
export const CSP_CONNECT_PATTERN = /^(https|wss):\/\/[^\s]+$/;

export function validateCspOrigins(config: AppConfig): string[] {
  const issues: string[] = [];
  const groups: Array<[keyof AppConfig["integrations"]["csp"], RegExp]> = [
    ["extraScriptSrc", CSP_SCRIPT_PATTERN],
    ["extraConnectSrc", CSP_CONNECT_PATTERN],
    ["extraFrameSrc", CSP_SCRIPT_PATTERN],
    ["extraStyleSrc", CSP_SCRIPT_PATTERN],
    ["extraImgSrc", CSP_SCRIPT_PATTERN],
  ];
  for (const [group, pattern] of groups) {
    for (const origin of config.integrations.csp[group]) {
      if (
        origin.includes("*") ||
        origin.includes("data:") ||
        origin.includes("unsafe-eval") ||
        !pattern.test(origin)
      ) {
        issues.push(
          `integrations.csp.${group}: invalid origin "${origin}". Use absolute https origins (wss also allowed for connect); wildcards and data: are not permitted.`,
        );
      }
    }
  }
  return issues;
}

export function validateCrossReferences(config: AppConfig): string[] {
  const issues: string[] = [];
  const providerIds = new Set(config.ai.providers.map((p) => p.id));
  if (providerIds.size !== config.ai.providers.length) {
    issues.push("ai.providers: duplicate provider ids are not allowed.");
  }

  const modelIds = new Set<string>();
  for (const model of config.ai.models) {
    if (modelIds.has(model.modelId)) {
      issues.push(`ai.models: duplicate model id "${model.modelId}".`);
    }
    modelIds.add(model.modelId);
    const prefix = model.modelId.split(":")[0] ?? "";
    if (!providerIds.has(prefix)) {
      issues.push(
        `ai.models: "${model.modelId}" references provider "${prefix}" which is not configured.`,
      );
    }
  }

  for (const [profile, def] of Object.entries(config.ai.routing)) {
    for (const id of def.order) {
      const model = config.ai.models.find((m) => m.modelId === id);
      if (!model) {
        issues.push(`ai.routing.${profile}: "${id}" is not in ai.models.`);
        continue;
      }
      if (def.needsTools && !model.toolCapable) {
        issues.push(`ai.routing.${profile}: "${id}" is not tool-capable.`);
      }
      if (model.quality < def.minQuality) {
        issues.push(
          `ai.routing.${profile}: "${id}" quality ${model.quality} is below minQuality ${def.minQuality}.`,
        );
      }
      const prefix = id.split(":")[0] ?? "";
      if (def.excludedProviders.includes(prefix)) {
        issues.push(`ai.routing.${profile}: "${id}" belongs to an excluded provider.`);
      }
    }
    const configured = def.order.some((id) => providerIds.has(id.split(":")[0] ?? ""));
    if (config.features.ai && def.order.length > 0 && !configured) {
      issues.push(
        `ai.routing.${profile}: no ordered model references a configured provider.`,
      );
    }
  }

  if (config.features.ai) {
    const hasRoute = Object.values(config.ai.routing).some((r) => r.order.length > 0);
    if (!hasRoute) {
      issues.push("ai.routing: at least one profile must have a non-empty order when AI is enabled.");
    }
  }

  if (!providerIds.has(config.ai.embeddings.providerId)) {
    issues.push(
      `ai.embeddings: provider "${config.ai.embeddings.providerId}" is not configured.`,
    );
  }
  for (const id of config.ai.extraction.modelIds) {
    if (!modelIds.has(id)) {
      issues.push(`ai.extraction: "${id}" is not in ai.models.`);
    }
  }

  if (config.identity.legalMode === "external") {
    const urls = config.identity.legalUrls;
    if (
      !urls.terms &&
      !urls.privacy &&
      !urls.dpa &&
      !urls.security
    ) {
      // Not an error: the app renders a clear "not configured" page.
    }
  }

  return [...issues, ...validateCspOrigins(config)];
}

