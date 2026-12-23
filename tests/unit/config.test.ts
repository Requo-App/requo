import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  ConfigError,
  _resetConfigCache,
  getConfig,
  getPublicBrandFingerprint,
  getRedactedConfig,
} from "@/lib/config/load";

const CONFIG_ENV_KEYS = [
  "REQUO_DEPLOYMENT_MODE",
  "REQUO_DOMAIN",
  "INNGEST_BASE_URL",
  "REQUO_CONFIG_FILE",
  "REQUO_PRODUCT_NAME",
  "REQUO_SUPPORT_EMAIL",
  "REQUO_HELP_CENTER_URL",
  "REQUO_LEGAL_MODE",
  "REQUO_HOSTING_PROVIDER",
  "REQUO_STORAGE_PROVIDER",
  "REQUO_PAYMENT_PROVIDER",
  "REQUO_MARKETING_ENABLED",
  "REQUO_ANALYTICS",
  "REQUO_PLAN_LIMITS",
  "REQUO_TRIAL_DAYS",
  "REQUO_ENTITLEMENT_POLICY",
  "REQUO_CSP_SCRIPT_SRC",
  "REQUO_SUBPROCESSORS",
  "REQUO_IDENTITY_JSON",
  "REQUO_FEATURES_JSON",
  "REQUO_INTEGRATIONS_JSON",
  "REQUO_CONFIG_STRICT",
  "AI_MODEL_CATALOG",
  "AI_ROUTING_PROFILES",
  "AI_PROVIDERS",
  "AI_INCLUDE_LEGACY_CUSTOM",
];

describe("configuration loader", () => {
  let tempDir: string;

  beforeEach(() => {
    _resetConfigCache();
    for (const key of CONFIG_ENV_KEYS) {
      vi.stubEnv(key, "");
    }
    tempDir = mkdtempSync(path.join(tmpdir(), "requo-config-"));
  });

  afterEach(() => {
    _resetConfigCache();
    vi.unstubAllEnvs();
  });

  it("resolves checked-in defaults that match Cloud behavior", () => {
    const config = getConfig();
    expect(config.deploymentMode).toBe("cloud");
    expect(config.identity.productName).toBe("Requo");
    expect(config.identity.supportEmail).toBe("support@requo.app");
    expect(config.identity.helpCenterUrl).toBe("https://docs.requo.app");
    expect(config.features.marketing).toBe(true);
    expect(config.limits.trialDays).toBe(14);
    expect(config.limits.tiers.free.membersPerBusiness).toBe(1);
    expect(config.ai.models).toHaveLength(15);
    expect(config.ai.providers).toHaveLength(6);
  });

  it("applies inline env overrides with the documented key names", () => {
    vi.stubEnv("REQUO_PRODUCT_NAME", "Acme Quotes");
    vi.stubEnv("REQUO_SUPPORT_EMAIL", "support@example.com");
    const config = getConfig();
    expect(config.identity.productName).toBe("Acme Quotes");
    expect(config.identity.supportEmail).toBe("support@example.com");
  });

  it("resolves runtime public settings for the browser store", async () => {
    vi.stubEnv("REQUO_PRODUCT_NAME", "Acme Quotes");
    vi.stubEnv("REQUO_SUPPORT_EMAIL", "support@example.com");
    vi.stubEnv("REQUO_HOSTING_PROVIDER", "Hetzner");
    vi.stubEnv("REQUO_STORAGE_PROVIDER", "MinIO");
    vi.stubEnv("REQUO_PAYMENT_PROVIDER", "Stripe");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://key@o1.ingest.sentry.io/1");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable-key");
    vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "vapid-key");

    const { getRuntimePublicSettings } = await import(
      "@/lib/config/public-server"
    );
    const settings = getRuntimePublicSettings();

    expect(settings.trialDays).toBe(14);
    expect(settings.legal.productName).toBe("Acme Quotes");
    expect(settings.legal.supportEmail).toBe("support@example.com");
    expect(settings.legal.hostingProvider).toBe("Hetzner");
    expect(settings.legal.storageProvider).toBe("MinIO");
    expect(settings.legal.paymentProvider).toBe("Stripe");
    expect(settings.sentryDsn).toBe("https://key@o1.ingest.sentry.io/1");
    expect(settings.supabaseUrl).toBe("https://project.supabase.co");
    expect(settings.supabaseKey).toBe("publishable-key");
    expect(settings.vapidPublicKey).toBe("vapid-key");
  });

  it("lets operators override or hide the help-center link", () => {
    vi.stubEnv("REQUO_HELP_CENTER_URL", "https://help.example.com");
    expect(getConfig().identity.helpCenterUrl).toBe("https://help.example.com");
    _resetConfigCache();

    vi.stubEnv("REQUO_HELP_CENTER_URL", "none");
    expect(getConfig().identity.helpCenterUrl).toBeNull();
  });

  it("uses neutral identity and disabled marketing for self-hosted by default", () => {
    vi.stubEnv("REQUO_DEPLOYMENT_MODE", "self-hosted");
    vi.stubEnv("REQUO_PRODUCT_NAME", "Acme Quotes");
    vi.stubEnv("REQUO_SUPPORT_EMAIL", "support@example.com");
    const config = getConfig();
    expect(config.identity.productName).toBe("Acme Quotes");
    expect(config.identity.helpCenterUrl).toBeNull();
    expect(config.identity.legalMode).toBe("external");
    expect(config.features.marketing).toBe(false);
    expect(config.features.billing).toBe(false);
    expect(config.features.analytics).toBe("none");
    expect(config.integrations.analytics).toBe("none");
  });

  it("allows http self-hosted origins and internal Inngest URLs", () => {
    vi.stubEnv("REQUO_DEPLOYMENT_MODE", "self-hosted");
    vi.stubEnv("REQUO_DOMAIN", "http://localhost:3000");
    vi.stubEnv("INNGEST_BASE_URL", "http://inngest:8288");
    const config = getConfig();
    expect(config.identity.domain).toBe("http://localhost:3000");
    expect(config.integrations.inngestBaseUrl).toBe("http://inngest:8288");
  });

  it("still requires https for Cloud origins and Inngest URLs", () => {
    vi.stubEnv("REQUO_DOMAIN", "http://localhost:3000");
    expect(() => getConfig()).toThrow(/https/);
    _resetConfigCache();
    vi.stubEnv("REQUO_DOMAIN", "https://requo.app");
    vi.stubEnv("INNGEST_BASE_URL", "http://inngest:8288");
    expect(() => getConfig()).toThrow(/https/);
  });

  it("rejects non-http schemes for self-hosted origins", () => {
    vi.stubEnv("REQUO_DEPLOYMENT_MODE", "self-hosted");
    vi.stubEnv("REQUO_DOMAIN", "ftp://example.com");
    expect(() => getConfig()).toThrow(/http or https/);
  });

  it("gives inline env precedence over a mounted config file", () => {
    const file = path.join(tempDir, "requo.json");
    writeFileSync(
      file,
      JSON.stringify({ identity: { productName: "From File" } }),
    );
    vi.stubEnv("REQUO_CONFIG_FILE", file);
    vi.stubEnv("REQUO_PRODUCT_NAME", "From Env");
    expect(getConfig().identity.productName).toBe("From Env");
  });

  it("reads section values from a mounted config file", () => {
    const file = path.join(tempDir, "requo.json");
    writeFileSync(
      file,
      JSON.stringify({ identity: { productName: "File Product" } }),
    );
    vi.stubEnv("REQUO_CONFIG_FILE", file);
    expect(getConfig().identity.productName).toBe("File Product");
  });

  it("lets a mounted config file override self-hosted neutral identity defaults", () => {
    vi.stubEnv("REQUO_DEPLOYMENT_MODE", "self-hosted");
    const file = path.join(tempDir, "requo.json");
    writeFileSync(
      file,
      JSON.stringify({
        identity: {
          productName: "File Product",
          supportEmail: "help@file.example",
        },
      }),
    );
    vi.stubEnv("REQUO_CONFIG_FILE", file);
    const config = getConfig();
    expect(config.identity.productName).toBe("File Product");
    expect(config.identity.supportEmail).toBe("help@file.example");
    expect(config.identity.helpCenterUrl).toBeNull();
    expect(config.features.marketing).toBe(false);
  });

  it("supports partial plan-limit overrides including null unlimited", () => {
    vi.stubEnv(
      "REQUO_PLAN_LIMITS",
      JSON.stringify({
        pro: { liveServicesPerBusiness: 25, membersPerBusiness: null },
      }),
    );
    const config = getConfig();
    expect(config.limits.tiers.pro.liveServicesPerBusiness).toBe(25);
    expect(config.limits.tiers.pro.membersPerBusiness).toBeNull();
    // Untouched keys fall back to defaults.
    expect(config.limits.tiers.pro.knowledgeSourcesPerBusiness).toBe(25);
  });

  it("rejects unknown plan-limit keys with a field-level error", () => {
    vi.stubEnv("REQUO_PLAN_LIMITS", JSON.stringify({ pro: { nope: 3 } }));
    expect(() => getConfig()).toThrow(ConfigError);
    expect(() => getConfig()).toThrow(/unknown key|unrecognized/i);
  });

  it("rejects invalid email and legal mode with actionable errors", () => {
    vi.stubEnv("REQUO_SUPPORT_EMAIL", "not-an-email");
    expect(() => getConfig()).toThrow(/supportEmail/);
    _resetConfigCache();
    vi.stubEnv("REQUO_SUPPORT_EMAIL", "");
    vi.stubEnv("REQUO_LEGAL_MODE", "bogus");
    expect(() => getConfig()).toThrow(/legalMode/);
  });

  it("rejects a model that references an unknown provider", () => {
    vi.stubEnv(
      "AI_MODEL_CATALOG",
      JSON.stringify([
        {
          modelId: "ghost:model",
          quality: 7,
          contextWindow: 1000,
          maxOutputTokens: 100,
          toolCapable: true,
          structuredOutput: false,
          limits: { rpm: 1, rpd: 1, tpm: 1, tpd: 1 },
          sharedWithProvider: [],
          dayResets: "rolling",
          costCentsPerMillion: { input: 0, output: 0 },
        },
      ]),
    );
    expect(() => getConfig()).toThrow(/not configured/);
  });

  it("rejects wildcard and data: CSP origins", () => {
    vi.stubEnv("REQUO_CSP_SCRIPT_SRC", "https://good.example,*");
    expect(() => getConfig()).toThrow(/invalid origin/);
  });

  it("rejects secrets embedded in config files", () => {
    const file = path.join(tempDir, "requo.json");
    writeFileSync(
      file,
      JSON.stringify({ integrations: { inngestAppId: "x", secret: "hunter2" } }),
    );
    vi.stubEnv("REQUO_CONFIG_FILE", file);
    expect(() => getConfig()).toThrow(/secret/i);
  });

  it("redacts configured API keys in config:print output", () => {
    vi.stubEnv("REQUO_DEPLOYMENT_MODE", "self-hosted");
    vi.stubEnv("GEMINI_API_KEY", "super-secret-value-123");
    const printed = JSON.stringify(getRedactedConfig());
    expect(printed).not.toContain("super-secret-value-123");
    expect(printed).toContain("apiKeyConfigured");
  });

  it("produces a stable public branding fingerprint", () => {
    const first = getPublicBrandFingerprint();
    _resetConfigCache();
    expect(getPublicBrandFingerprint()).toBe(first);
    vi.stubEnv("REQUO_PRODUCT_NAME", "Different");
    _resetConfigCache();
    expect(getPublicBrandFingerprint()).not.toBe(first);
  });

  it("rejects arbitrary openai-compatible providers in Cloud mode", () => {
    vi.stubEnv(
      "AI_PROVIDERS",
      JSON.stringify([
        {
          id: "rogue",
          kind: "openai-compatible",
          baseUrl: "https://api.example.com/v1",
          apiKeyEnv: "ROGUE_KEY",
        },
      ]),
    );
    expect(() => getConfig()).toThrow(/Cloud deployments cannot register/);
  });
});
