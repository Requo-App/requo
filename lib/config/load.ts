import "server-only";

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

import defaultsFile from "../../config/defaults.json";
import plansFile from "../../config/plans.json";
import aiCatalogFile from "../../config/ai.catalog.json";
import {
  appConfigSchema,
  type AppConfig,
  type IdentityConfig,
  type FeaturesConfig,
  type LimitsConfig,
  type IntegrationsConfig,
  type AiConfig,
} from "./schema";
import { parseDeploymentMode } from "../deployment-mode";

// ---------------------------------------------------------------------------
// Configuration loader
//
// Precedence (highest first):
//   1. inline environment JSON / individual env vars
//   2. mounted configuration file (REQUO_CONFIG_FILE)
//   3. checked-in defaults under config/
//
// Config is resolved and validated once per process and cached. Changes need
// a restart. No secret value is ever read from a config file: providers only
// reference an environment variable by name (`apiKeyEnv`).
// ---------------------------------------------------------------------------

import {
  ConfigError,
  deepMerge,
  readEnv,
  readFileConfig,
  readJson,
  stripComments,
  stripUnknown,
} from "./load-read";
import {
  SELF_HOSTED_IDENTITY,
  applyFeaturesEnvOverrides,
  applyIdentityEnvOverrides,
  applyIntegrationsEnvOverrides,
  applyLimitsEnvOverrides,
} from "./load-sections";
import { assertNoSecrets, validateCrossReferences } from "./load-validation";

export { ConfigError } from "./load-read";
export {
  SELF_HOSTED_IDENTITY,
  applyFeaturesEnvOverrides,
  applyIdentityEnvOverrides,
  applyIntegrationsEnvOverrides,
  applyLimitsEnvOverrides,
} from "./load-sections";
export { assertNoSecrets, validateCrossReferences, validateCspOrigins } from "./load-validation";

export function hasFullAiCatalogOverride(): boolean {
  return Boolean(
    readEnv("REQUO_AI_CONFIG_FILE") ||
      readEnv("AI_MODEL_CATALOG") ||
      readEnv("AI_ROUTING_PROFILES") ||
      readEnv("AI_PROVIDERS"),
  );
}

function loadAiConfig(deploymentMode: AppConfig["deploymentMode"]): AiConfig {
  let base = stripComments(aiCatalogFile) as unknown as AiConfig;

  const file = readEnv("REQUO_AI_CONFIG_FILE");
  if (file) {
    const resolved = path.isAbsolute(file) ? file : path.resolve(/*turbopackIgnore: true*/ process.cwd(), file);
    let parsed: unknown;
    try {
      parsed = stripComments(JSON.parse(readFileSync(resolved, "utf8")));
    } catch (error) {
      throw new ConfigError(
        `REQUO_AI_CONFIG_FILE="${file}" must be readable JSON: ${
          error instanceof Error ? error.message : error
        }`,
      );
    }
    base = deepMerge(base, parsed);
  }

  const catalog = readJson("AI_MODEL_CATALOG");
  const routing = readJson("AI_ROUTING_PROFILES");
  const providers = readJson("AI_PROVIDERS");
  base = deepMerge(base, {
    ...(catalog ? { models: catalog } : {}),
    ...(routing ? { routing } : {}),
    ...(providers ? { providers } : {}),
  });

  // In Cloud mode, arbitrary OpenAI-compatible endpoints are not allowed.
  // Built-in adapters (including the nvidia openai-compatible adapter) remain.
  if (deploymentMode === "cloud") {
    for (const provider of base.providers) {
      if (!provider.builtin && provider.kind === "openai-compatible") {
        throw new ConfigError(
          `Cloud deployments cannot register arbitrary openai-compatible provider "${provider.id}". Use REQUO_DEPLOYMENT_MODE=self-hosted.`,
        );
      }
    }
  }

  return base;
}

let cached: AppConfig | null = null;

/** Resolve, validate and cache the configuration for this process. */
export function getConfig(): AppConfig {
  if (cached) return cached;

  const deploymentMode = parseDeploymentMode(process.env.REQUO_DEPLOYMENT_MODE);
  const fileConfig = readFileConfig();
  // Self-hosted neutral identity replaces checked-in defaults but still loses
  // to a mounted config file and inline env.
  let base = deepMerge(
    stripComments(defaultsFile) as unknown as Record<string, unknown>,
    deploymentMode === "self-hosted" ? { identity: SELF_HOSTED_IDENTITY } : {},
  );
  base = deepMerge(base, fileConfig);

  const sectionEnv: Record<string, unknown> = {
    identity: readJson("REQUO_IDENTITY_JSON"),
    features: readJson("REQUO_FEATURES_JSON"),
    limits: readJson("REQUO_LIMITS_JSON"),
    integrations: readJson("REQUO_INTEGRATIONS_JSON"),
  };
  for (const [key, value] of Object.entries(sectionEnv)) {
    if (value !== undefined) base = deepMerge(base, { [key]: value });
  }

  const raw = {
    deploymentMode,
    identity: applyIdentityEnvOverrides(base.identity as IdentityConfig),
    features: applyFeaturesEnvOverrides(base.features as FeaturesConfig, deploymentMode),
    ai: loadAiConfig(deploymentMode),
    limits: applyLimitsEnvOverrides(
      stripComments(plansFile) as LimitsConfig,
      deploymentMode,
    ),
    integrations: applyIntegrationsEnvOverrides(
      base.integrations as IntegrationsConfig,
      deploymentMode,
    ),
  };

  assertNoSecrets(raw, "config");

  const parsedWithIssues =
    process.env.REQUO_CONFIG_STRICT === "0"
      ? appConfigSchema.safeParse(stripUnknown(raw, stripComments(defaultsFile)))
      : appConfigSchema.safeParse(raw);

  if (!parsedWithIssues.success) {
    const issues = parsedWithIssues.error.issues.map(
      (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`,
    );
    throw new ConfigError(`Invalid configuration (${issues.length} issue(s)):`, issues);
  }

  const config = parsedWithIssues.data as AppConfig;
  const crossIssues = validateCrossReferences(config);
  if (crossIssues.length > 0) {
    throw new ConfigError(
      `Invalid configuration (${crossIssues.length} cross-reference issue(s)):`,
      crossIssues,
    );
  }

  cached = config;
  return config;
}

/** Clear the cached config. Intended for tests only. */
export function _resetConfigCache(): void {
  cached = null;
}

/** Stable fingerprint of the public (build-time) branding. */
export function getPublicBrandFingerprint(): string {
  const { identity, features } = getConfig();
  const payload = JSON.stringify({
    productName: identity.productName,
    tagline: identity.tagline,
    description: identity.description,
    domain: identity.domain,
    brandFont: identity.brandFont,
    marketing: features.marketing,
    legalMode: identity.legalMode,
  });
  return createHash("sha256").update(payload).digest("hex").slice(0, 16);
}

/** Redacted view of the resolved config. Never includes secret values. */
export function getRedactedConfig(): Record<string, unknown> {
  const config = getConfig();
  return JSON.parse(
    JSON.stringify({
      deploymentMode: config.deploymentMode,
      identity: {
        ...config.identity,
        socialLinks: `${config.identity.socialLinks.length} configured`,
        subprocessors: `${config.identity.subprocessors.length} configured`,
      },
      features: config.features,
      ai: {
        providers: config.ai.providers.map((p) => ({
          id: p.id,
          kind: p.kind,
          enabled: p.enabled,
          apiKeyConfigured: p.apiKeyEnv ? Boolean(process.env[p.apiKeyEnv]) : true,
        })),
        modelCount: config.ai.models.length,
        routingProfiles: Object.keys(config.ai.routing),
        embeddings: config.ai.embeddings,
        extraction: config.ai.extraction,
      },
      limits: config.limits,
      integrations: config.integrations,
      publicBrandFingerprint: getPublicBrandFingerprint(),
    }),
  ) as Record<string, unknown>;
}

