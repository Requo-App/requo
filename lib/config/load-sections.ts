/** Per-section environment overrides for the resolved configuration. */
import "server-only";

import {
  type AppConfig,
  type IdentityConfig,
  type FeaturesConfig,
  type LimitsConfig,
  type IntegrationsConfig,
} from "./schema";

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

import { ConfigError, isRecord, readBool, readEnv, readJson, readList } from "./load-read";
export const SELF_HOSTED_IDENTITY: Partial<IdentityConfig> = {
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

export function applyIdentityEnvOverrides(identity: IdentityConfig): IdentityConfig {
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
    REQUO_HOSTING_PROVIDER: "hostingProvider",
    REQUO_STORAGE_PROVIDER: "storageProvider",
    REQUO_PAYMENT_PROVIDER: "paymentProvider",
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

export function applyLimitsEnvOverrides(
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
      if (!Object.hasOwn(out.tiers, tier)) {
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

export function applyIntegrationsEnvOverrides(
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
    !readEnv("REQUO_ANALYTICS")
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

export function applyFeaturesEnvOverrides(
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
    if (!readEnv("REQUO_ANALYTICS")) {
      out.analytics = "none";
    }
    if (readEnv("REQUO_LEGAL_MODE") === undefined) out.legalMode = "external";
  }
  return out;
}

