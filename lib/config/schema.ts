/**
 * Configuration schemas and inferred types.
 *
 * This module is intentionally free of `server-only` and filesystem access so
 * that types (and the small public identity helper) can be imported anywhere.
 * The actual loading and validation happens in `lib/config/load.ts`.
 *
 * The guiding rule from the agnosticism plan: configure what differs between
 * deployments, keep in code what defines the product or protects tenants.
 */
import { z } from "zod";

export const deploymentModes = ["cloud", "self-hosted"] as const;
export const legalModes = ["requo", "generic", "external"] as const;
export const analyticsIntegrations = ["none"] as const;
export const brandFonts = ["apfel", "none", "custom"] as const;

export const quotaDimensions = ["rpm", "rpd", "tpm", "tpd"] as const;
export const dayResets = [
  "rolling",
  "utc-midnight",
  "pacific-midnight",
] as const;
export const providerKinds = [
  "openai-compatible",
  "google",
  "groq",
  "openrouter",
  "cloudflare",
] as const;
export const socialProviderNames = ["google"] as const;

const nonNegativeInt = z.number().int().min(0);
const positiveInt = z.number().int().min(1);
const url = z.url();
const httpsUrl = z
  .url()
  .refine((value) => new URL(value).protocol === "https:", {
    message: "URL must use https",
  });
const webUrl = z.url().refine((value) => {
  const protocol = new URL(value).protocol;
  return protocol === "http:" || protocol === "https:";
}, {
  message: "URL must use http or https",
});
const email = z.email();

export const modelIdSchema = z
  .string()
  .regex(/^[^:]+:.+$/, "modelId must be 'provider:model'")
  .transform((value) => value as `${string}:${string}`);
export const envNameSchema = z
  .string()
  .regex(/^[A-Z][A-Z0-9_]*$/, "must be an environment variable name");
export const providerIdSchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/, "must be a lowercase id");

export const modelQuotaLimitsSchema = z
  .object({
    rpm: nonNegativeInt,
    rpd: nonNegativeInt,
    tpm: nonNegativeInt,
    tpd: nonNegativeInt,
    neuronsPerMillion: z
      .object({ input: nonNegativeInt, output: nonNegativeInt })
      .optional(),
  })
  .strict();

export const modelEntrySchema = z
  .object({
    modelId: modelIdSchema,
    quality: z.number().min(1).max(10),
    contextWindow: positiveInt,
    maxOutputTokens: positiveInt,
    toolCapable: z.boolean(),
    structuredOutput: z.boolean(),
    limits: modelQuotaLimitsSchema,
    sharedWithProvider: z.array(z.enum(quotaDimensions)),
    dayResets: z.enum(dayResets),
    costCentsPerMillion: z.object({
      input: z.number().min(0),
      output: z.number().min(0),
    }),
    reserve: z.boolean().optional(),
  })
  .strict();

export const aiProviderSchema = z
  .object({
    id: providerIdSchema,
    kind: z.enum(providerKinds),
    baseUrl: url.optional(),
    apiKeyEnv: envNameSchema.nullable().optional(),
    headers: z.record(z.string(), z.string()).optional(),
    enabled: z.boolean().default(true),
    /** Built-in adapters are resolved by lib/ai/registry.ts; cannot be added in Cloud mode. */
    builtin: z.boolean().default(false),
  })
  .strict();

export const routingProfileSchema = z
  .object({
    needsTools: z.boolean(),
    minQuality: z.number().min(1).max(10),
    order: z.array(modelIdSchema),
    excludedProviders: z.array(z.string()),
    reasoning: z.string().default(""),
  })
  .strict();

export const routingSchema = z.object({
  assistant_chat: routingProfileSchema,
  agent_chat: routingProfileSchema,
  quote_draft: routingProfileSchema,
  quote_improvement: routingProfileSchema,
  short_text: routingProfileSchema,
  extraction: routingProfileSchema,
});

export const embeddingsSchema = z
  .object({
    providerId: providerIdSchema,
    model: z.string().min(1),
    dimensions: positiveInt,
    cacheTtlSeconds: positiveInt,
    maxAttemptsWrite: positiveInt,
    maxAttemptsRead: positiveInt,
  })
  .strict();

export const extractionSchema = z
  .object({
    modelIds: z.array(modelIdSchema),
  })
  .strict();

export const aiConfigSchema = z
  .object({
    providers: z.array(aiProviderSchema),
    models: z.array(modelEntrySchema),
    routing: routingSchema,
    embeddings: embeddingsSchema,
    extraction: extractionSchema,
    neuronPool: positiveInt,
  })
  .strict();

export const identitySchema = z
  .object({
    productName: z.string().min(1),
    companyName: z.string().min(1),
    legalEntity: z.string().min(1),
    tagline: z.string().min(1),
    description: z.string().min(1),
    twitterHandle: z.string().min(1),
    supportEmail: email,
    /** Public documentation site. Null hides help-center links in a self-hosted install. */
    helpCenterUrl: httpsUrl.nullable(),
    privacyEmail: email,
    securityEmail: email,
    socialLinks: z.array(httpsUrl),
    domain: webUrl,
    logoUrl: httpsUrl.nullable(),
    logoMode: z.enum(["glyph", "none", "image"]),
    iconUrl: httpsUrl.nullable(),
    ogImageUrl: httpsUrl.nullable(),
    brandFont: z.enum(brandFonts),
    brandFontUrl: httpsUrl.nullable(),
    legalMode: z.enum(legalModes),
    legalUrls: z.object({
      terms: httpsUrl.nullable(),
      privacy: httpsUrl.nullable(),
      dpa: httpsUrl.nullable(),
      security: httpsUrl.nullable(),
    }),
    legal: z.object({
      address: z.string().min(1),
      country: z.string().min(1),
      governingLaw: z.string().min(1),
      venue: z.string().min(1),
      effectiveDate: z.string().min(1),
      hostingProvider: z.string().min(1),
      storageProvider: z.string().min(1),
      paymentProvider: z.string().min(1),
    }),
    subprocessors: z.array(
      z.object({
        name: z.string().min(1),
        purpose: z.string().min(1),
        url: httpsUrl.nullable(),
        location: z.string().min(1),
      }),
    ),
  })
  .strict();

export const featuresSchema = z
  .object({
    marketing: z.boolean(),
    billing: z.boolean(),
    ai: z.boolean(),
    importerExtraction: z.boolean(),
    analytics: z.enum(analyticsIntegrations),
    legalMode: z.enum(legalModes),
  })
  .strict();

export const limitKeySchema = z.enum([
  "aiWeightedCreditsPerMonth",
  "assistantMessagesPerDay",
  "assistantFileUploadsPerDay",
  "agentSessionsPerMonth",
  "agentFileUploadsPerDay",
  "requoDocumentEmailsPerDay",
  "requoDocumentEmailsPerMonth",
  "autoFollowUpEmailsPerDay",
  "autoFollowUpEmailsPerMonth",
  "activeAutoFollowUpsPerBusiness",
  "freeBusinessesPerOwner",
  "membersPerBusiness",
  "liveServicesPerBusiness",
  "quoteLibraryEntriesPerBusiness",
  "knowledgeSourcesPerBusiness",
  "customFieldsPerService",
  "publicInquiryAttachmentMaxBytes",
]);

export const limitsSchema = z
  .object({
    trialDays: positiveInt,
    entitlementPolicy: z.enum(["full", "plans"]),
    analyticsHistoryMonths: z
      .object({
        free: positiveInt,
        pro: positiveInt,
        business: positiveInt.nullable(),
      })
      .strict(),
    quoteReminderDays: z
      .object({
        followUp: positiveInt,
        expiringSoon: positiveInt,
      })
      .strict(),
    tiers: z.object({
      free: z.record(limitKeySchema, nonNegativeInt.nullable()),
      pro: z.record(limitKeySchema, nonNegativeInt.nullable()),
      business: z.record(limitKeySchema, nonNegativeInt.nullable()),
    }),
  })
  .strict();

const cspOriginsSchema = z
  .object({
    extraScriptSrc: z.array(z.string()),
    extraConnectSrc: z.array(z.string()),
    extraFrameSrc: z.array(z.string()),
    extraStyleSrc: z.array(z.string()),
    extraImgSrc: z.array(z.string()),
  })
  .strict();

export const integrationsSchema = z
  .object({
    csp: cspOriginsSchema,
    analytics: z.enum(analyticsIntegrations),
    oauth: z.object({ providers: z.array(z.enum(socialProviderNames)) }),
    inngestAppId: z.string().min(1),
    inngestBaseUrl: webUrl.nullable(),
  })
  .strict();

export const appConfigSchema = z
  .object({
    deploymentMode: z.enum(deploymentModes),
    identity: identitySchema,
    features: featuresSchema,
    ai: aiConfigSchema,
    limits: limitsSchema,
    integrations: integrationsSchema,
  })
  .strict()
  .superRefine((config, ctx) => {
    if (config.deploymentMode !== "cloud") return;
    const checkHttps = (value: string | null, path: (string | number)[]) => {
      if (value && new URL(value).protocol !== "https:") {
        ctx.addIssue({
          code: "custom",
          path,
          message: "URL must use https in cloud deployments",
        });
      }
    };
    checkHttps(config.identity.domain, ["identity", "domain"]);
    checkHttps(config.integrations.inngestBaseUrl, [
      "integrations",
      "inngestBaseUrl",
    ]);
  });

export type AppConfig = z.infer<typeof appConfigSchema>;
export type IdentityConfig = z.infer<typeof identitySchema>;
export type FeaturesConfig = z.infer<typeof featuresSchema>;
export type AiConfig = z.infer<typeof aiConfigSchema>;
export type LimitsConfig = z.infer<typeof limitsSchema>;
export type IntegrationsConfig = z.infer<typeof integrationsSchema>;
export type ModelEntry = z.infer<typeof modelEntrySchema>;
export type AiProvider = z.infer<typeof aiProviderSchema>;
export type UsageLimitKey = z.infer<typeof limitKeySchema>;