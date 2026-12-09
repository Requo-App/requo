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

export class ConfigError extends Error {
  override readonly name = "ConfigError";
  readonly issues: string[];

  constructor(message: string, issues: string[] = []) {
    super(issues.length ? `${message}\n  - ${issues.join("\n  - ")}` : message);
    this.issues = issues;
  }
}

const CONFIG_ROOT = path.resolve(process.cwd(), "config");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Remove comment keys (`$comment`) recursively so JSONC-style docs stay valid. */
function stripComments(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripComments);
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (key.startsWith("$")) continue;
    out[key] = stripComments(item);
  }
  return out;
}

function deepMerge<T>(base: T, override: unknown): T {
  if (!isRecord(override)) return base;
  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [key, value] of Object.entries(override)) {
    if (isRecord(value) && isRecord(result[key])) {
      result[key] = deepMerge(result[key], value);
    } else {
      result[key] = value;
    }
  }
  return result as T;
}

/**
 * Remove unknown keys using the checked-in defaults as a shape. Used only in
 * the documented `REQUO_CONFIG_STRICT=0` escape hatch. Arrays are left intact.
 */
function stripUnknown(value: unknown, shape: unknown): unknown {
  if (Array.isArray(value) || !isRecord(value)) return value;
  if (!isRecord(shape)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (key.startsWith("$") || !(key in shape)) continue;
    out[key] = stripUnknown(item, shape[key]);
  }
  return out;
}

function readEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function readBool(name: string): boolean | undefined {
  const value = readEnv(name)?.toLowerCase();
  if (value === undefined) return undefined;
  if (["1", "true", "yes", "on"].includes(value)) return true;
  if (["0", "false", "no", "off"].includes(value)) return false;
  throw new ConfigError(`${name} must be one of 1/0/true/false.`);
}

function readJson(name: string): unknown | undefined {
  const raw = readEnv(name);
  if (!raw) return undefined;
  try {
    return stripComments(JSON.parse(raw));
  } catch (error) {
    throw new ConfigError(
      `${name} must be valid JSON: ${error instanceof Error ? error.message : error}`,
    );
  }
}

function readList(name: string): string[] | undefined {
  const value = readEnv(name);
  if (!value) return undefined;
  if (value.startsWith("[")) {
    const parsed = readJson(name);
    return Array.isArray(parsed) ? parsed.map(String) : undefined;
  }
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function readFileConfig(): Record<string, unknown> {
  const file = readEnv("REQUO_CONFIG_FILE");
  if (!file) return {};
  const resolved = path.isAbsolute(file) ? file : path.resolve(process.cwd(), file);
  let raw: string;
  try {
    raw = readFileSync(resolved, "utf8");
  } catch (error) {
    throw new ConfigError(
      `REQUO_CONFIG_FILE="${file}" could not be read: ${
        error instanceof Error ? error.message : error
      }`,
    );
  }
  try {
    const parsed = stripComments(JSON.parse(raw));
    if (!isRecord(parsed)) {
      throw new ConfigError("REQUO_CONFIG_FILE must contain a JSON object.");
    }
    return parsed;
  } catch (error) {
    if (error instanceof ConfigError) throw error;
    throw new ConfigError(
      `REQUO_CONFIG_FILE="${file}" must be valid JSON: ${
        error instanceof Error ? error.message : error
      }`,
    );
  }
}

/** True when a full AI catalog override is present (inline or file). */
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
    const resolved = path.isAbsolute(file) ? file : path.resolve(process.cwd(), file);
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

/** Neutral (non-Requo) identity used when no override is supplied. */
const SELF_HOSTED_IDENTITY: Partial<IdentityConfig> = {
  productName: "Service Hub",
  companyName: "Service Hub",
  legalEntity: "Service Hub",
  supportEmail: "support@example.com",
  helpCenterUrl: null,
  privacyEmail: "privacy@example.com",
  securityEmail: "security@example.com",
  domain: "https://example.com",
  logoMode: "none",
  socialLinks: [],
  brandFont: "none",
  legalMode: "external",
  legalUrls: { terms: null, privacy: null, dpa: null, security: null },
  subprocessors: [],
};

function applyIdentityEnvOverrides(identity: IdentityConfig): IdentityConfig {
  const stringEnv: Record<string, keyof IdentityConfig> = {
    REQUO_PRODUCT_NAME: "productName",
    REQUO_COMPANY_NAME: "companyName",
    REQUO_LEGAL_ENTITY: "legalEntity",
    REQUO_TAGLINE: "tagline",
    REQUO_DESCRIPTION: "description",
    REQUO_TWITTER_HANDLE: "twitterHandle",
    REQUO_SUPPORT_EMAIL: "supportEmail",
    REQUO_PRIVACY_EMAIL: "privacyEmail",
    REQUO_SECURITY_EMAIL: "securityEmail",
    REQUO_DOMAIN: "domain",
  };
  const out: Record<string, unknown> = { ...identity };
  for (const [name, key] of Object.entries(stringEnv)) {
    const value = readEnv(name);
    if (value) out[key] = value;
  }
  // `none` explicitly hides the link; any other value must be a valid HTTPS
  // URL and is validated by the identity schema.
  const helpCenterUrl = readEnv("REQUO_HELP_CENTER_URL");
  if (helpCenterUrl?.toLowerCase() === "none") {
    out.helpCenterUrl = null;
  } else if (helpCenterUrl) {
    out.helpCenterUrl = helpCenterUrl;
  }

  const logoUrl = readEnv("REQUO_LOGO_URL");
  if (logoUrl) {
    out.logoUrl = logoUrl;
    out.logoMode = "image";
  }
  const logoMode = readEnv("REQUO_LOGO_MODE");
  if (logoMode) out.logoMode = logoMode;
  const iconUrl = readEnv("REQUO_ICON_URL");
  if (iconUrl) out.iconUrl = iconUrl;
  const ogImageUrl = readEnv("REQUO_OG_IMAGE_URL");
  if (ogImageUrl) out.ogImageUrl = ogImageUrl;
  const brandFont = readEnv("REQUO_BRAND_FONT");
  if (brandFont) out.brandFont = brandFont;
  const brandFontUrl = readEnv("REQUO_BRAND_FONT_URL");
  if (brandFontUrl) out.brandFontUrl = brandFontUrl;
  const legalMode = readEnv("REQUO_LEGAL_MODE");
  if (legalMode) out.legalMode = legalMode;

  const socialLinks = readJson("REQUO_SOCIAL_LINKS");
  if (socialLinks !== undefined) {
    if (!Array.isArray(socialLinks)) {
      throw new ConfigError("REQUO_SOCIAL_LINKS must be a JSON array of URLs.");
    }
    out.socialLinks = socialLinks;
  }
  const subprocessors = readJson("REQUO_SUBPROCESSORS");
  if (subprocessors !== undefined) {
    if (!Array.isArray(subprocessors)) {
      throw new ConfigError("REQUO_SUBPROCESSORS must be a JSON array.");
    }
    out.subprocessors = subprocessors;
  }

  const legal = { ...identity.legal };
  const legalEnv: Record<string, keyof typeof legal> = {
    REQUO_LEGAL_ADDRESS: "address",
    REQUO_LEGAL_COUNTRY: "country",
    REQUO_GOVERNING_LAW: "governingLaw",
    REQUO_VENUE: "venue",
    REQUO_LEGAL_EFFECTIVE_DATE: "effectiveDate",
  };
  for (const [name, key] of Object.entries(legalEnv)) {
    const value = readEnv(name);
    if (value) legal[key] = value;
  }
  out.legal = legal;

  const legalUrls = { ...identity.legalUrls };
  for (const key of ["terms", "privacy", "dpa", "security"] as const) {
    const value = readEnv(`REQUO_${key.toUpperCase()}_URL`);
    if (value) legalUrls[key] = value;
  }
  out.legalUrls = legalUrls;

  return out as IdentityConfig;
}

function applyLimitsEnvOverrides(
  limits: LimitsConfig,
  deploymentMode: AppConfig["deploymentMode"],
): LimitsConfig {
  const out: LimitsConfig = {
    ...limits,
    tiers: {
      free: { ...limits.tiers.free },
      pro: { ...limits.tiers.pro },
      business: { ...limits.tiers.business },
    },
  };
  const trialDays = readEnv("REQUO_TRIAL_DAYS");
  if (trialDays) {
    const value = Number(trialDays);
    if (!Number.isInteger(value) || value < 1) {
      throw new ConfigError("REQUO_TRIAL_DAYS must be a positive integer.");
    }
    out.trialDays = value;
  }
  const policy = readEnv("REQUO_ENTITLEMENT_POLICY");
  if (policy) {
    out.entitlementPolicy = policy as LimitsConfig["entitlementPolicy"];
  } else if (deploymentMode === "self-hosted") {
    out.entitlementPolicy = "full";
  }
  const overrides = readJson("REQUO_PLAN_LIMITS");
  if (overrides !== undefined) {
    if (!isRecord(overrides)) {
      throw new ConfigError("REQUO_PLAN_LIMITS must be a JSON object.");
    }
    for (const [tier, values] of Object.entries(overrides)) {
      if (!(tier in out.tiers)) {
        throw new ConfigError(`REQUO_PLAN_LIMITS: unknown tier "${tier}".`);
      }
      if (!isRecord(values)) {
        throw new ConfigError(`REQUO_PLAN_LIMITS.${tier} must be an object.`);
      }
      Object.assign(out.tiers[tier as keyof typeof out.tiers], values);
    }
  }
  return out;
}

function applyIntegrationsEnvOverrides(
  integrations: IntegrationsConfig,
  deploymentMode: AppConfig["deploymentMode"],
): IntegrationsConfig {
  const out: IntegrationsConfig = {
    ...integrations,
    csp: { ...integrations.csp },
    oauth: { ...integrations.oauth },
  };
  if (
    deploymentMode === "self-hosted" &&
    !readEnv("REQUO_ANALYTICS") &&
    process.env.VERCEL !== "1"
  ) {
    out.analytics = "none";
  }
  const cspEnvKeys: Record<keyof IntegrationsConfig["csp"], string> = {
    extraScriptSrc: "REQUO_CSP_SCRIPT_SRC",
    extraConnectSrc: "REQUO_CSP_CONNECT_SRC",
    extraFrameSrc: "REQUO_CSP_FRAME_SRC",
    extraStyleSrc: "REQUO_CSP_STYLE_SRC",
    extraImgSrc: "REQUO_CSP_IMG_SRC",
  };
  for (const [key, envKey] of Object.entries(cspEnvKeys)) {
    const value = readList(envKey);
    if (value) out.csp[key as keyof IntegrationsConfig["csp"]] = value;
  }
  const analytics = readEnv("REQUO_ANALYTICS");
  if (analytics) out.analytics = analytics as IntegrationsConfig["analytics"];
  const providers = readList("AUTH_SOCIAL_PROVIDERS");
  if (providers) {
    out.oauth.providers = providers as IntegrationsConfig["oauth"]["providers"];
  }
  const appId = readEnv("INNGEST_APP_ID");
  if (appId) out.inngestAppId = appId;
  const baseUrl = readEnv("INNGEST_BASE_URL");
  if (baseUrl) out.inngestBaseUrl = baseUrl;
  return out;
}

function applyFeaturesEnvOverrides(
  features: FeaturesConfig,
  deploymentMode: AppConfig["deploymentMode"],
): FeaturesConfig {
  const out: FeaturesConfig = { ...features };
  const bools: Record<string, keyof FeaturesConfig> = {
    REQUO_MARKETING_ENABLED: "marketing",
    REQUO_BILLING_ENABLED: "billing",
    REQUO_AI_ENABLED: "ai",
    REQUO_IMPORTER_EXTRACTION_ENABLED: "importerExtraction",
  };
  for (const [name, key] of Object.entries(bools)) {
    const value = readBool(name);
    if (value !== undefined) out[key] = value as never;
  }
  const analytics = readEnv("REQUO_ANALYTICS");
  if (analytics) out.analytics = analytics as FeaturesConfig["analytics"];
  const legalMode = readEnv("REQUO_LEGAL_MODE");
  if (legalMode) out.legalMode = legalMode as FeaturesConfig["legalMode"];

  if (deploymentMode === "self-hosted") {
    // Sensible self-hosted defaults that can still be overridden above.
    if (readBool("REQUO_MARKETING_ENABLED") === undefined) out.marketing = false;
    if (readEnv("REQUO_BILLING_DRIVER") === "none" || !readEnv("REQUO_BILLING_DRIVER")) {
      out.billing = false;
    }
    if (!readEnv("REQUO_ANALYTICS") && process.env.VERCEL !== "1") {
      out.analytics = "none";
    }
    if (readEnv("REQUO_LEGAL_MODE") === undefined) out.legalMode = "external";
  }
  return out;
}

const SECRET_KEY = /(apiKey|password|secret|token|privateKey)/i;

function assertNoSecrets(value: unknown, path = "config"): void {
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

const CSP_SCRIPT_PATTERN = /^https:\/\/[^\s]+$/;
const CSP_CONNECT_PATTERN = /^(https|wss):\/\/[^\s]+$/;

function validateCspOrigins(config: AppConfig): string[] {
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

function validateCrossReferences(config: AppConfig): string[] {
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

let cached: AppConfig | null = null;

/** Resolve, validate and cache the configuration for this process. */
export function getConfig(): AppConfig {
  if (cached) return cached;

  const deploymentMode = parseDeploymentMode(process.env.REQUO_DEPLOYMENT_MODE);
  const fileConfig = readFileConfig();
  let base = deepMerge(stripComments(defaultsFile) as unknown as Record<string, unknown>, fileConfig);
  if (deploymentMode === "self-hosted") {
    base = deepMerge(base, { identity: SELF_HOSTED_IDENTITY });
  }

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

export { CONFIG_ROOT };
