# Open-Source and Self-Hosted Agnosticism Plan

**Status:** Superseded / mostly implemented; Vercel references below are historical
**Date:** 2026-11-21
**Scope:** Repository-wide deployment configurability
**Related:** [`docs/self-hosting.md`](../self-hosting.md),
[`docs/setup/ai-provider-limits.md`](../setup/ai-provider-limits.md),
PRs #203—#211

> **Current state (2026-12):** Use [Self-hosting](../self-hosting.md) and the
> focused guides under [`docs/self-hosting/`](../self-hosting/configuration.md)
> for the authoritative configuration. Requo's two first-class hosts are
> Cloudflare Workers (Requo Cloud) and Node.js 24 via Docker/VPS (`Dockerfile`);
> Vercel and Vercel-specific config (`vercel.json`, `VERCEL_URL`, Vercel
> analytics, `x-vercel-ip-country`) were removed from the codebase.
> `REQUO_ANALYTICS` supports only `none`. Geo detection defaults to
> `cf-ipcountry` with `GEO_COUNTRY_HEADER` as the sole override, and Cloud cron
> schedules live in `wrangler.toml`. Mentions of Vercel or Vercel analytics
> below describe the original plan, not current behavior.

---

## 1. Executive summary

Requo is one AGPL-3.0-only codebase with two deployment modes: the managed
Requo Cloud service and independent self-hosted installations. The
infrastructure layer is already substantially vendor-agnostic: database,
object storage, realtime, billing, email, cache, push, and most optional
integrations are selected through environment variables and adapter modules.

The remaining hardcoding is concentrated in four clusters:

1. **AI** — the model catalog, routing order, provider list, extraction
   models, and embedding model are compiled into TypeScript.
2. **Deployment identity** — product name, company identity, support and
   privacy emails, domains, social links, legal claims, email sender name, and
   auth copy are Requo-specific constants.
3. **Cloud product surface** — plan limits, prices, plan copy, marketing
   pages, comparison pages, and legal/subprocessor claims describe Requo Cloud
   and ship to self-hosted installs.
4. **Operational assumptions** — CSP vendor origins, health-check labels,
   Vercel analytics and cron, Google-only OAuth, and the Inngest app ID.

This plan makes the **deployment decisions** configurable while deliberately
keeping **product behavior and security rules** in code. The guiding rule is:

> Configure what differs between deployments. Keep in code what defines the
> product, protects tenants, or must not be user-editable.

The plan is phased so each step is independently reviewable and shippable.
Phase 1 (AI) is the critical path and directly addresses the reported
problem. Phases 3–5 make a self-hosted install stop looking and behaving like
Requo Cloud. Phases 6–8 close integration, content, and documentation gaps.

---

## 2. Goals and success criteria

### 2.1 Goals

- A self-hoster can deploy Requo without editing application source.
- A self-hoster can use their own AI provider, model catalog, and routing
  order through configuration.
- A self-hoster can present their own product name, domain, support email,
  logo, legal identity, and email sender.
- A self-hosted install does not advertise Requo Cloud pricing, checkout,
  marketing claims, or subprocessors.
- Requo Cloud behavior is unchanged by default.
- Every configurable value is validated at startup with an actionable error.
- Secrets remain environment-only and are never written to config files.
- Tests, documentation, and `.env.example` describe the supported surface.

### 2.2 Success criteria

A minimal self-hosted deployment can start with:

```env
REQUO_DEPLOYMENT_MODE=self-hosted
DATABASE_URL=postgresql://...
BETTER_AUTH_SECRET=...
BETTER_AUTH_URL=https://quotes.example.com
REQUO_STORAGE_DRIVER=local
REQUO_EMAIL_DRIVER=smtp
SMTP_HOST=...
SMTP_PORT=587
EMAIL_DOMAIN=example.com
EMAIL_FROM_DEFAULT=Acme Quotes <quotes@example.com>
REQUO_PRODUCT_NAME=Acme Quotes
REQUO_SUPPORT_EMAIL=support@example.com
AI_CUSTOM_BASE_URL=https://api.openai.com/v1
AI_CUSTOM_API_KEY=...
AI_CUSTOM_MODEL=gpt-4.1-mini
```

and see:

- their product name in the app shell, auth pages, metadata, and emails;
- their AI model used by Assistant, Agent, quote drafting, and short-text
  surfaces;
- no Requo pricing, checkout, marketing pages, or subprocessor claims;
- a clear configuration message where an optional capability is not set.

### 2.3 Non-goals

- Rewriting the inquiry → quote → invoice workflow as configurable data.
- Making authorization, tenant isolation, or security rules configurable.
- Supporting arbitrary database schemas or migration paths.
- Building a general-purpose CMS for marketing pages.
- Providing legal advice or auto-generating jurisdiction-specific terms.
- Supporting every AI provider SDK; generic OpenAI-compatible endpoints cover
  most self-hosted needs.
- Replacing Better Auth or adding a generic OIDC provider in the first pass.
- Making Cloud billing prices editable by end users.

---

## 3. Definitions

### 3.1 Deployment configuration

Values that legitimately differ between two installations of the same
product:

- infrastructure endpoints and credentials;
- AI providers, models, and routing order;
- product/company identity and contact details;
- enabled optional features;
- plan limits and trial length;
- legal page destinations;
- extra CSP origins;
- email sender identity.

### 3.2 Product behavior

Values that define what Requo **is** and must stay in code:

- tenant isolation and `businessId` scoping;
- role and plan authorization;
- inquiry, quote, acceptance, invoice, and payment state transitions;
- business types, behavior packs, scope recipes, and intake field rules;
- audit logging and security controls;
- data schema and migrations;
- provider adapter implementations.

### 3.3 "No hardcoded" boundary

"No hardcoded" means no **deployment-specific literal** that a self-hoster
would otherwise have to fork the repository to change. It does not mean every
string in the codebase becomes an environment variable. Provider SDK setup,
product copy for Cloud, and domain taxonomy are allowed to remain code as long
as:

- self-hosted installs can replace or disable the surface;
- the value is not a secret;
- changing it does not require editing business logic.

### 3.4 Configuration is not a secret store

API keys, SMTP passwords, webhook secrets, and signing keys stay in
environment variables. Config files may reference an environment variable by
name (for example `"apiKeyEnv": "OPENAI_API_KEY"`) but must never contain the
secret itself. This keeps config files safe to commit, mount, and share.

---

## 4. Audit

### 4.1 Method

The audit covered:

- `lib/env.ts` and `.env.example` for the current configuration contract;
- `lib/ai/*` for model, provider, routing, quota, cost, embedding, and
  extraction behavior;
- `lib/storage/*`, `lib/email/*`, `lib/billing/*`, `lib/cache/*`,
  `lib/rate-limit/*`, `lib/push/*`, `lib/inngest/*` for adapter boundaries;
- `lib/plans/*`, `lib/billing/plans.ts`, `lib/billing/currencies.ts` for plan
  and price data;
- `lib/seo/*`, `features/legal/*`, `components/shared/brand-*`,
  `components/marketing/*`, `app/(marketing)/*`, `app/(auth)/*` for identity
  and content;
- `lib/security/csp.ts`, `next.config.ts`, `vercel.json`, admin health and
  configuration surfaces for operational assumptions;
- `scripts/seed.ts`, `scripts/check-model-catalog.ts`, and `docs/` for
  developer and operator workflows.

### 4.2 Already agnostic

| Area | Mechanism | Notes |
| --- | --- | --- |
| Deployment mode | `REQUO_DEPLOYMENT_MODE=cloud\|self-hosted` | Missing value preserves historical Cloud behavior |
| Database | `DATABASE_URL`, `DATABASE_MIGRATION_URL` | Postgres is the tested target |
| Object storage | `REQUO_STORAGE_DRIVER=supabase\|s3\|local` | S3-compatible endpoints supported; local disk default |
| Realtime | `REQUO_REALTIME_DRIVER=supabase\|none` | Notifications work without Realtime |
| Billing | `REQUO_BILLING_DRIVER=none\|polar` | Self-hosted defaults to `none` |
| Email | `REQUO_EMAIL_DRIVER=auto\|resend\|mailtrap\|brevo\|smtp` | Four adapters; named driver tried first |
| Auth | Better Auth | Email/password works without external identity |
| Optional Google OAuth | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Only built-in social provider today |
| Bot protection | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Optional |
| Error reporting | `NEXT_PUBLIC_SENTRY_DSN` | Optional |
| Help center link | `REQUO_HELP_CENTER_URL` | Optional; defaults to `https://docs.requo.app` |
| Push | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Optional |
| Jobs | Inngest + `/api/cron/*` routes | Inngest app ID is currently hardcoded |
| Cache | Upstash-compatible REST variables | Optional; database/in-process fallbacks |
| App URL | `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` | Used for metadata, links, OAuth callbacks |
| One custom AI endpoint | `AI_CUSTOM_*` | Self-hosted only; one model, prepended to profiles |
| Demo seed | `DEMO_*` | Business name/slug/owner/tokens overridable |

This is a strong base. The plan preserves these contracts and extends the same
pattern to the remaining surfaces.

### 4.3 Remaining hardcoding

#### 4.3.1 AI

| What | Where | Impact |
| --- | --- | --- |
| 15 model entries with quality, context, output ceiling, tool/structured capability, RPM/RPD/TPM/TPD, shared quota dimensions, reset boundary, cost, reserve tier | `lib/ai/catalog.ts` (`BASE_CATALOG`) | A self-hoster cannot add, remove, or replace models without editing code |
| 6 routing profiles with 46 model IDs, `needsTools`, `minQuality`, `excludedProviders`, reasoning | `lib/ai/routing-profiles.ts` | Surface order is compiled in; a new model cannot be routed |
| 4 extraction model IDs, duplicated between catalog and profile | `lib/ai/catalog.ts` (`EXTRACTION_MODEL_IDS`), `lib/ai/routing-profiles.ts` | Importer is Gemini-specific by construction |
| 5 provider adapters and base URLs | `lib/ai/registry.ts` | Only one generic OpenAI-compatible endpoint besides built-ins |
| Provider name union and display labels | `lib/ai/model-options.ts` | New provider IDs are rejected by `isAiProviderName` |
| Embedding model `gemini-embedding-001` and 768 dimensions | `lib/ai/embedding-constants.ts`, `lib/ai/embeddings.ts` | Self-hoster must use Gemini for embeddings |
| Off-catalog embedding quota accounting | `lib/ai/capacity-selector.ts` (`OFF_CATALOG_ACCOUNTING`) | Embedding model quota is a special case |
| Prefix allowlist for drift comparison | `lib/ai/catalog-drift.ts` (`REGISTRY_PREFIXES`) | Configured provider prefixes would be stripped incorrectly |
| Provider health labels and admin config matrix | `lib/admin/health-checks.ts`, `features/admin/components/system/admin-config-matrix.tsx` | Admin UI names vendors directly |
| Cloudflare neuron pool constant | `lib/ai/catalog.ts` (`CLOUDFLARE_DAILY_NEURON_POOL`) | Provider-specific quota model |

#### 4.3.2 Identity, brand, legal, and email

| What | Where |
| --- | --- |
| Site name, Twitter handle, tagline, description, five social URLs | `lib/seo/site.ts` |
| Company/product name, support/privacy emails, domain, address, country, effective date, hosting/storage/payment provider claims, governing law, venue | `features/legal/config.ts` |
| Security email and policy URL | `lib/security/security-txt.ts` |
| Hardcoded `Requo` wordmark and `aria-label="Requo"` | `components/shared/brand-wordmark.tsx`, `components/shared/brand-mark.tsx` |
| Requo glyph paths | `lib/brand/glyph.ts` |
| Default sender `Requo Notifications <notifications@test.requo.app>` | `lib/email/senders.ts` |
| `EMAIL_DOMAIN` default `test.requo.app` | `lib/env.ts` |
| Google-only OAuth and `trustedProviders: ["google"]` | `lib/auth/config.ts`, `features/auth/components/social-auth-buttons.tsx` |
| ~205 `Requo` references across marketing, auth, legal, SEO, and email copy | multiple |
| `© 2026 Requo, Inc.` footer | `components/marketing/marketing-footer.tsx` |
| `https://app.requo.io` fallback (inconsistent with `requo.app`) | `features/analytics/jobs/digest.ts`, `features/analytics/jobs/scheduled-reports.ts` |

#### 4.3.3 Plans, limits, pricing, and entitlements

| What | Where |
| --- | --- |
| 3 tiers, 17 limits each, 14-day trial | `lib/plans/plans.ts`, `lib/plans/usage-limits.ts` |
| Plan labels, descriptions, highlights, FAQs, AI draft allowance copy | `lib/plans/catalog.ts` |
| 11 currencies × 4 prices | `lib/billing/plans.ts`, `lib/billing/currencies.ts` |
| Public pricing page and `/pricing.md` | `app/(marketing)/pricing/page.tsx`, `app/pricing.md/route.ts` |
| In-app upgrade prompts and plan sheet | `features/billing/*`, `features/entitlements/*` |

Self-hosted mode already resolves to the full entitlement tier and defaults
billing to `none`; the pricing routes already `notFound()` when billing is
disabled. The remaining gap is that the rest of the marketing surface still
ships Requo Cloud copy, and limits cannot be adjusted by an operator who wants
quotas without billing.

#### 4.3.4 Marketing and legal content

| What | Where |
| --- | --- |
| ~8,400 lines of Requo-specific marketing copy across features, solutions, compare, guides, and about | `components/marketing/*`, `app/(marketing)/*` |
| Subprocessor list asserts Groq, Gemini, OpenRouter, Cloudflare, NVIDIA, Polar, Resend, Supabase, and Vercel | `app/(marketing)/subprocessors`, `features/legal/components/subprocessors-page.tsx` |
| Security page asserts Vercel/Supabase encryption and hosting | `features/legal/components/security-page.tsx` |
| About page hardcodes `support@requo.app` and `privacy@requo.app` | `app/(marketing)/about/page.tsx` |
| Pricing markdown hardcodes Requo, Polar, and tax copy | `app/pricing.md/route.ts` |
| `llms.txt`, sitemap, robots, OG images, auth metadata | `app/llms.txt/route.ts`, `app/sitemap.ts`, `app/opengraph-image.tsx`, `app/(auth)/*` |

A self-hosted install that renders these pages makes claims that are false for
that operator. Genericizing 8,400 lines of copy is not the right first move;
gating the Cloud marketing surface is.

#### 4.3.5 Integrations and operations

| What | Where |
| --- | --- |
| Hardcoded Turnstile and Vercel script origins | `lib/security/csp.ts` |
| Vercel Analytics/Speed Insights imported unconditionally | `app/layout.tsx` |
| Vercel-only cron schedule | `vercel.json` |
| Inngest app ID `requo` | `lib/inngest/client.ts` |
| Upstash-only cache/rate-limit transport | `lib/cache`, `lib/rate-limit` |
| Vendor-specific health checks and labels | `lib/admin/health-checks.ts` |
| Vendor-specific email quota adapters | `lib/email/provider-quotas.ts` |

Provider adapter code is allowed to remain vendor-specific. The **list** of
providers shown in the UI, the health checks that run, and the CSP origins
must be derived from configuration.

#### 4.3.6 Domain content that should stay in code

These are product content, not deployment configuration:

- business types and behavior packs;
- scope block recipes and required kinds;
- inquiry field taxonomy and qualification rules;
- quote/invoice/payment state machines;
- seeded demo businesses and quote content (developer data, not production
  configuration).

They may gain extension points later, but they are not part of this plan's
required scope.

### 4.4 Severity and ordering

| Cluster | Severity for self-hosting | Phase |
| --- | --- | --- |
| AI catalog/routing/providers | **Blocking** for the stated goal | 1–2 |
| Identity/legal/email | **Blocking** for a credible branded install | 3 |
| Marketing/legal claims | **High** — false claims and Cloud pricing | 4 |
| Plans/limits | **Medium** — full entitlements already bypass limits | 5 |
| Integrations/CSP/health | **Medium** — mostly cosmetic/operational | 6 |
| Embeddings/extraction | **Medium** — chat/quotes work without them | 7 |
| Docs/guardrails | **High** — otherwise drift returns | 8 |

### 4.5 Notable inconsistencies found during the audit

These are small, concrete defects worth fixing inside the relevant phase:

- `features/analytics/jobs/digest.ts` and `scheduled-reports.ts` fall back to
  `https://app.requo.io`, while the canonical domain is `requo.app`.
- `lib/env.ts` defaults `EMAIL_DOMAIN` to `test.requo.app`; a self-hosted
  install that enables email but forgets to set it would send from a Requo
  test domain.
- `lib/inngest/client.ts` hardcodes the Inngest app ID `requo`; multiple
  self-hosted installs sharing an Inngest account would collide.
- `lib/auth/config.ts` sets `trustedProviders: ["google"]`; adding another
  social provider needs a coordinated change.
- `docs/README.md` still says Next.js is pinned to `16.4.2`; `package.json`
  is on `16.4.6`. Update in the docs phase.
- The brand font files under `public/fonts/` are Requo-brand assets. Confirm
  their license before shipping them to self-hosters and provide a fallback
  stack.
- The `X-Requo-Idempotency-Key` provider header is internal and harmless, but
  should be documented as an implementation detail, not a brand surface.

---

## 5. Target architecture

### 5.1 Configuration sources and precedence

Introduce one configuration layer with three sources, highest precedence
first:

1. **Inline environment JSON** for small deployments and single-value
   overrides.
2. **Mounted configuration file** via `REQUO_CONFIG_FILE`.
3. **Checked-in defaults** under `config/`, matching current Cloud behavior.

If both inline env and file are set for the same section, the inline env value
wins. If neither is set, the checked-in defaults load. This preserves
zero-config Cloud behavior and gives self-hosters a single file to mount.

### 5.2 File layout

```
config/
  requo.config.example.json   # documented example, no secrets
  ai.catalog.json             # default model catalog + routing + providers + embeddings
  plans.json                  # default tiers, limits, trial, display prices
lib/config/
  schema.ts                   # Zod schemas and inferred types
  load.ts                     # source resolution, parsing, validation, caching
  identity.ts                 # typed identity getters
  features.ts                 # feature flags
  limits.ts                   # plan/limit getters
  integrations.ts             # CSP, analytics, health, optional integrations
  index.ts                    # public server-only surface
```

`lib/config` must be server-only. Client components receive resolved values
through server components or a small provider, never by importing the loader.

### 5.3 Schema and types

Each section gets a Zod schema. The loader exports inferred types so call
sites do not duplicate shapes.

Example top-level shape:

```jsonc
{
  "identity": { /* product, company, contact, social, legal */ },
  "features": { /* marketing, billing, ai, importer, analytics */ },
  "ai": { /* providers, models, routing, embeddings, extraction */ },
  "limits": { /* trialDays, tiers */ },
  "integrations": { /* csp, analytics, health, oauth */ }
}
```

Validation is strict: unknown keys fail (or warn in a documented
`REQUO_CONFIG_STRICT=0` escape hatch), numeric ranges are enforced, and
cross-references are checked.

### 5.4 Secrets

- Config files contain no secrets.
- Provider entries reference an environment variable name via `apiKeyEnv`.
- The loader reads only that named variable and never logs its value.
- `config:check` prints a redacted summary.
- Admin config surfaces show "configured / not configured", never values.

### 5.5 Build-time versus runtime

This distinction must be explicit in the docs and the UI:

| Class | Examples | When read |
| --- | --- | --- |
| Runtime integration config | AI keys/endpoints, storage, email, billing, cache, push | Request time |
| Build-time branding | `NEXT_PUBLIC_*` values, static marketing pages, metadata, OG images, sitemap, icons | Build time |
| Runtime server identity | Support email in a server-rendered legal page, email sender, API responses | Request time |

Consequences:

- Branding changes require a rebuild when they affect statically generated
  pages or `NEXT_PUBLIC_*` variables.
- Integration credential changes require only a restart.
- `config:check` emits a fingerprint of the resolved public branding and
  warns when it differs from the build fingerprint.
- Self-hosting docs include a "build once per deployment" recommendation and
  a Docker build example.

### 5.6 Validation and failure behavior

- Validate at module load with a clear, aggregated error listing every
  invalid field.
- Fail startup on invalid config rather than degrading silently.
- Allow optional capabilities to be **absent**, not invalid: no AI key means
  AI surfaces show a configuration message; no email key means auth email is
  unavailable and the app says so.
- `npm run config:check` runs the same validation without starting Next.js.
- `npm run config:print` prints a redacted resolved configuration for support.

### 5.7 Caching and reload

- Resolve and validate once per process; cache the result.
- Configuration changes require a restart. Do not hot-reload provider
  clients or database connections.
- Document this in the admin system page and self-hosting guide.

### 5.8 Cloud parity

- Move the current AI catalog and routing values into `config/ai.catalog.json`
  **verbatim**.
- Move current plan limits and prices into `config/plans.json` **verbatim**.
- Add snapshot tests that the resolved defaults equal the pre-change values.
- Cloud may keep its own production config, but the repository defaults must
  remain the behavior Cloud had before this plan.
- Self-hosted-only overrides (custom AI providers) remain blocked in Cloud
  mode unless a future explicit policy change allows them.

### 5.9 Security

- Config is operator-controlled, but still untrusted input: validate types,
  ranges, URLs, and cross-references.
- Custom AI provider base URLs: allow `http` and `https`; reject embedded
  credentials, non-HTTP protocols, and malformed URLs. Self-hosted may use
  private network addresses intentionally (Ollama, vLLM); do not block them.
- CSP extra origins: allow only `https:` (and `wss:` for connect), never `*`,
  `data:`, or `unsafe-eval` additions.
- Config files must not be writable by the web process in production.
- Admin config surfaces must be read-only unless a separate, audited write
  path is designed later.
- Never expose secrets through the admin API, logs, error messages, or
  serialized config.

---

## 6. Configuration reference (target)

### 6.1 Identity

| Env / config key | Default | Purpose |
| --- | --- | --- |
| `identity.productName` / `REQUO_PRODUCT_NAME` | `Requo` | App shell, auth copy, metadata, emails |
| `identity.companyName` / `REQUO_COMPANY_NAME` | `Requo` | Legal/footer identity |
| `identity.legalEntity` / `REQUO_LEGAL_ENTITY` | `Requo` | Contracts, legal pages |
| `identity.tagline` / `REQUO_TAGLINE` | current tagline | Metadata and hero |
| `identity.description` / `REQUO_DESCRIPTION` | current description | Metadata and structured data |
| `identity.supportEmail` / `REQUO_SUPPORT_EMAIL` | `support@requo.app` (Cloud) | Support links |
| `identity.privacyEmail` / `REQUO_PRIVACY_EMAIL` | `privacy@requo.app` (Cloud) | Privacy contact |
| `identity.securityEmail` / `REQUO_SECURITY_EMAIL` | `security@requo.app` (Cloud) | `security.txt` |
| `identity.socialLinks` / `REQUO_SOCIAL_LINKS` | current five URLs | Organization `sameAs`, footer |
| `identity.legal.address` / `REQUO_LEGAL_ADDRESS` | current address | Legal pages |
| `identity.legal.country` / `REQUO_LEGAL_COUNTRY` | `Philippines` | Structured data, legal pages |
| `identity.legal.governingLaw` / `REQUO_GOVERNING_LAW` | current text | Terms |
| `identity.legal.venue` / `REQUO_VENUE` | current text | Terms |
| `identity.legal.effectiveDate` / `REQUO_LEGAL_EFFECTIVE_DATE` | current date | Legal pages |
| `identity.logoUrl` / `REQUO_LOGO_URL` | built-in glyph | App shell and emails |
| `identity.iconUrl` / `REQUO_ICON_URL` | `app/icon.svg` | Metadata icons |
| `identity.ogImageUrl` / `REQUO_OG_IMAGE_URL` | generated | Social previews |
| `identity.brandFont` / `REQUO_BRAND_FONT` | `apfel` (Cloud) | Optional brand font |

For self-hosted mode, identity defaults should be neutral or absent rather
than Requo-specific. The operator must set at least `productName` and
`supportEmail` to avoid shipping Requo branding.

### 6.2 Features

| Key | Default | Purpose |
| --- | --- | --- |
| `features.marketing` / `REQUO_MARKETING_ENABLED` | `true` Cloud, `false` self-hosted | Render or gate Cloud marketing pages |
| `features.billing` / derived from `REQUO_BILLING_DRIVER` | `true` Cloud, `false` self-hosted | Pricing, checkout, upgrade UI |
| `features.ai` / `REQUO_AI_ENABLED` | auto (provider configured) | AI surfaces |
| `features.importerExtraction` / `REQUO_IMPORTER_EXTRACTION_ENABLED` | auto | AI-assisted file extraction |
| `features.analytics` / `REQUO_ANALYTICS` | `vercel` on Vercel, `none` otherwise | Analytics integration |
| `features.legalMode` / `REQUO_LEGAL_MODE` | `requo` Cloud, `external` self-hosted | Legal page behavior |

### 6.3 AI

See Section 7 for the full schema. Summary:

- `ai.providers` — provider IDs, kinds, base URLs, `apiKeyEnv` references.
- `ai.models` — `ModelEntry` objects.
- `ai.routing` — one definition per profile.
- `ai.embeddings` — provider/model/dimensions.
- `ai.extraction` — provider/model IDs and capability flags.
- Existing `AI_RPM_*`, `AI_RPD_*`, `AI_TPM_*`, `AI_TPD_*` remain supported as
  provider-level overrides.

### 6.4 Limits

| Key | Default | Purpose |
| --- | --- | --- |
| `limits.trialDays` / `REQUO_TRIAL_DAYS` | `14` | Pro trial length |
| `limits.tiers.free` / `REQUO_PLAN_LIMITS` | current free limits | Per-tier limits |
| `limits.tiers.pro` | current Pro limits | Per-tier limits |
| `limits.tiers.business` | current Business limits | Per-tier limits |
| `REQUO_ENTITLEMENT_POLICY` | `full` self-hosted, `plans` Cloud | Whether limits are enforced without billing |

`null` means unlimited. Unknown limit keys fail validation. Missing keys fall
back to the checked-in defaults.

### 6.5 Integrations

| Key | Default | Purpose |
| --- | --- | --- |
| `integrations.csp.extraScriptSrc` / `REQUO_CSP_SCRIPT_SRC` | `[]` | Additional script origins |
| `integrations.csp.extraConnectSrc` / `REQUO_CSP_CONNECT_SRC` | `[]` | Additional connect origins |
| `integrations.csp.extraFrameSrc` / `REQUO_CSP_FRAME_SRC` | `[]` | Additional frame origins |
| `integrations.analytics` / `REQUO_ANALYTICS` | `none` self-hosted | `none` or `vercel` |
| `integrations.oauth.providers` / `AUTH_SOCIAL_PROVIDERS` | `["google"]` if keys set | Optional social providers |
| `INNGEST_APP_ID` | `requo` | Inngest app identifier |
| `INNGEST_BASE_URL` | provider default | Self-hosted Inngest server |

---

## 7. AI configuration deep dive

### 7.1 Why a bare model env var is not enough

The router selects a model using metadata that is not present in a model ID:

- quality score;
- context window and maximum output tokens;
- tool-calling and structured-output capability;
- requests/tokens per minute and per day;
- which quota dimensions are shared across the provider;
- reset boundary (rolling, UTC midnight, Pacific midnight);
- list price for cost observability;
- reserve-tier status.

A single `AI_MODEL=gpt-4.1-mini` is therefore useful as a **simple mode**, but
the catalog must be structured for routing and quota enforcement.

### 7.2 Simple mode (backward compatible)

Keep the existing `AI_CUSTOM_*` variables. They configure one
OpenAI-compatible model, prepended to every chat/completion profile:

```env
AI_CUSTOM_BASE_URL=https://api.openai.com/v1
AI_CUSTOM_API_KEY=...
AI_CUSTOM_MODEL=gpt-4.1-mini
AI_CUSTOM_TOOLS=true
AI_CUSTOM_QUALITY=9
AI_CUSTOM_CONTEXT_WINDOW=131072
AI_CUSTOM_MAX_OUTPUT_TOKENS=8192
AI_CUSTOM_COST_INPUT=40
AI_CUSTOM_COST_OUTPUT=160
AI_RPM_CUSTOM=60
```

Behavior is unchanged: the model participates in capacity-aware ordering and
fallback, and Cloud never registers it. This remains the recommended path for
a single-provider self-hosted install.

### 7.3 Full catalog mode

A full catalog override replaces the built-in models and routing. It is
selected by any of:

```env
REQUO_AI_CONFIG_FILE=/etc/requo/ai.catalog.json
# or inline, for small catalogs
AI_MODEL_CATALOG='[...]'
AI_ROUTING_PROFILES='{...}'
AI_PROVIDERS='[...]'
```

When a full catalog is present:

- `AI_CUSTOM_*` is ignored unless `AI_INCLUDE_LEGACY_CUSTOM=true`.
- Built-in model IDs are not routed.
- `check:models` validates only configured providers and models.
- Admin UI lists only configured models.

Example catalog:

```jsonc
{
  "providers": [
    {
      "id": "openai",
      "kind": "openai-compatible",
      "baseUrl": "https://api.openai.com/v1",
      "apiKeyEnv": "OPENAI_API_KEY"
    },
    {
      "id": "local",
      "kind": "openai-compatible",
      "baseUrl": "http://127.0.0.1:11434/v1",
      "apiKeyEnv": null
    }
  ],
  "models": [
    {
      "modelId": "openai:gpt-4.1-mini",
      "quality": 9,
      "contextWindow": 1048576,
      "maxOutputTokens": 32768,
      "toolCapable": true,
      "structuredOutput": true,
      "limits": { "rpm": 0, "rpd": 0, "tpm": 0, "tpd": 0 },
      "sharedWithProvider": [],
      "dayResets": "rolling",
      "costCentsPerMillion": { "input": 40, "output": 160 }
    },
    {
      "modelId": "local:qwen3:8b",
      "quality": 7,
      "contextWindow": 32768,
      "maxOutputTokens": 8192,
      "toolCapable": true,
      "structuredOutput": false,
      "limits": { "rpm": 0, "rpd": 0, "tpm": 0, "tpd": 0 },
      "sharedWithProvider": [],
      "dayResets": "rolling",
      "costCentsPerMillion": { "input": 0, "output": 0 }
    }
  ],
  "routing": {
    "assistant_chat": {
      "needsTools": true,
      "minQuality": 7,
      "order": ["openai:gpt-4.1-mini", "local:qwen3:8b"],
      "excludedProviders": []
    },
    "agent_chat": {
      "needsTools": true,
      "minQuality": 7,
      "order": ["local:qwen3:8b", "openai:gpt-4.1-mini"],
      "excludedProviders": []
    },
    "quote_draft": {
      "needsTools": false,
      "minQuality": 7,
      "order": ["openai:gpt-4.1-mini", "local:qwen3:8b"],
      "excludedProviders": []
    },
    "quote_improvement": {
      "needsTools": false,
      "minQuality": 7,
      "order": ["openai:gpt-4.1-mini", "local:qwen3:8b"],
      "excludedProviders": []
    },
    "short_text": {
      "needsTools": false,
      "minQuality": 5,
      "order": ["local:qwen3:8b", "openai:gpt-4.1-mini"],
      "excludedProviders": []
    },
    "extraction": {
      "needsTools": false,
      "minQuality": 7,
      "order": [],
      "excludedProviders": []
    }
  },
  "embeddings": {
    "providerId": "openai",
    "model": "text-embedding-3-small",
    "dimensions": 1536
  },
  "extraction": {
    "modelIds": []
  }
}
```

### 7.4 Providers

Supported provider kinds:

| Kind | Adapter | Use |
| --- | --- | --- |
| `openai-compatible` | `createOpenAICompatible` | OpenAI, Ollama, vLLM, LiteLLM, Together, Fireworks, gateways |
| `google` | `@ai-sdk/google` | Gemini chat, multimodal extraction, embeddings |
| `groq` | `@ai-sdk/groq` | Groq-specific SDK features |
| `openrouter` | `@openrouter/ai-sdk-provider` | OpenRouter ranking/headers |
| `cloudflare` | `createOpenAICompatible` with account URL | Workers AI |

Provider fields:

```jsonc
{
  "id": "openai",
  "kind": "openai-compatible",
  "baseUrl": "https://api.openai.com/v1",
  "apiKeyEnv": "OPENAI_API_KEY",
  "headers": { "X-Custom-Header": "value" },
  "enabled": true
}
```

Rules:

- `id` must be unique, lowercase, and match `^[a-z][a-z0-9-]*$`.
- `modelId` prefixes must refer to a configured provider.
- `apiKeyEnv` must match `^[A-Z][A-Z0-9_]*$`; `null` is allowed for local
  unauthenticated endpoints.
- `baseUrl` must be `http` or `https` and must not contain credentials.
- Cloud mode rejects `kind: "openai-compatible"` unless the provider ID is a
  known built-in, preserving the existing policy that Cloud does not route to
  arbitrary endpoints.
- Provider-specific headers are allowed in self-hosted mode; do not log them.

### 7.5 Routing

Each profile keeps the current semantics:

- `needsTools`: filter out models without tool support.
- `minQuality`: filter out low-quality models.
- `order`: explicit fallback order.
- `excludedProviders`: providers never offered a request.
- `reasoning`: optional human-readable note shown in admin/docs.

Validation:

- every ID in `order` exists in `models`;
- every ID satisfies `needsTools` and `minQuality`;
- no ID belongs to an excluded provider;
- every model is referenced by at least one profile, or is explicitly marked
  `reserve`/`unrouted`;
- at least one profile has a non-empty order unless AI is disabled.

### 7.6 Embeddings

Move the embedding choice into config:

```jsonc
{
  "embeddings": {
    "providerId": "openai",
    "model": "text-embedding-3-small",
    "dimensions": 1536,
    "cacheTtlSeconds": 86400,
    "maxAttemptsWrite": 3,
    "maxAttemptsRead": 1
  }
}
```

Implementation requirements:

- `lib/ai/embedding-constants.ts` becomes getters over resolved config.
- `lib/ai/embeddings.ts` resolves the provider by ID instead of importing
  Google directly.
- Support `google` and `openai-compatible` embedding providers first.
- For Google, keep `outputDimensionality`; for OpenAI-compatible, pass
  `dimensions` where the provider supports it and validate the returned vector
  length.
- Store the model ID and dimensions alongside each embedding so a config
  change can be detected.
- On read, skip vectors whose model/dimensions do not match the configured
  embedding; fall back to lexical retrieval.
- Add a backfill job/script that re-embeds rows with mismatched metadata.
- Do not drop old vectors until the backfill completes.

Database change:

- Add nullable `embedding_model` and `embedding_dimensions` columns to
  `knowledge` and `knowledge_files` (or one `embedding_meta` JSONB column).
- Migration is additive and backward compatible.
- Existing rows have `NULL` metadata and are re-embedded by the backfill.

### 7.7 Extraction

The importer currently calls Gemini directly because it needs multimodal
document parts and Gemini JSON response mode. Do not pretend this is portable
without a capability check.

Phase 1:

- Keep the Gemini adapter.
- Move `EXTRACTION_MODEL_IDS` into `ai.extraction.modelIds`.
- If no extraction model is configured or no Gemini key exists, disable
  AI-assisted extraction and show a clear message. Deterministic extractors
  continue to work.

Phase 7:

- Define an extraction adapter interface with capabilities:
  `{ pdf: boolean; images: boolean; jsonMode: boolean }`.
- Keep the Gemini adapter.
- Add an OpenAI-compatible adapter for text and image inputs where supported.
- For PDFs, either use a provider with native PDF support or extract text
  locally and send text. Investigate a PDF text extractor before promising
  parity; `mammoth` already covers DOCX, but PDF support needs a dependency or
  a provider capability.
- Never silently send a PDF to a provider that cannot read it.

### 7.8 Compatibility and migration

| Current state | New behavior |
| --- | --- |
| No AI env | AI disabled with configuration message |
| `AI_CUSTOM_*` only | Same as today: one model prepended to profiles |
| `AI_CUSTOM_*` + full catalog | Full catalog wins; `AI_CUSTOM_*` ignored unless `AI_INCLUDE_LEGACY_CUSTOM=true` |
| `AI_RPM_*` / `AI_TPM_*` | Still override provider-level limits after config load |
| Built-in catalog | Loaded from `config/ai.catalog.json`; same values |
| `check:models` | Validates configured providers; skips missing credentials |
| Cloud | Rejects arbitrary `openai-compatible` providers; built-ins unchanged |

### 7.9 Validation rules

| Rule | Error behavior |
| --- | --- |
| Unique provider IDs | Fail boot |
| Unique model IDs | Fail boot |
| Model prefix matches a configured provider | Fail boot |
| Routing IDs exist | Fail boot |
| Routing capability/quality constraints | Fail boot |
| `needsTools` profiles contain a tool-capable model | Fail boot |
| `contextWindow > 0`, `maxOutputTokens > 0`, `0 <= quality <= 10` | Fail boot |
| Quota values are non-negative integers | Fail boot |
| `dayResets` is a known value | Fail boot |
| Cost values are non-negative | Fail boot |
| Embedding dimensions are positive | Fail boot |
| Embedding provider supports embeddings | Fail boot |
| Extraction model is tool-capable false and provider supports files | Warn or fail when extraction is enabled |
| Unknown keys | Fail in strict mode; warn with `REQUO_CONFIG_STRICT=0` |
| Secrets present in config | Fail boot with "use env" |

### 7.10 Drift check

Update `scripts/check-model-catalog.ts` and `lib/ai/catalog-drift.ts`:

- derive `REGISTRY_PREFIXES` from configured providers;
- compare configured model IDs against live provider listings;
- skip providers without credentials;
- add `--offline` for CI (structural validation only);
- report unlisted models as informational, not failures;
- never query custom endpoints by default (they may be private).

---

## 8. Identity, brand, legal, and email

### 8.1 Identity module

Replace constants in `lib/seo/site.ts` and `features/legal/config.ts` with
getters from `lib/config/identity.ts`. Keep the exported names where possible
to minimize churn, but make them functions or resolved objects.

Consumers to update:

- `app/layout.tsx` metadata, structured data, viewport.
- `app/(marketing)/*` metadata and copy.
- `app/(auth)/*` metadata.
- `app/llms.txt/route.ts`, `app/sitemap.ts`, `app/robots.ts`.
- `app/opengraph-image.tsx`, `app/(marketing)/opengraph-image.tsx`.
- `app/icon.svg` / `apple-icon` metadata.
- `lib/seo/structured-data.ts` organization name, logo, `sameAs`.
- `lib/security/security-txt.ts`.
- `components/shared/brand-mark.tsx`, `brand-wordmark.tsx`.
- `components/marketing/marketing-footer.tsx`.
- `components/shell/auth-shell.tsx`.
- `features/legal/*`.
- `features/admin/forbidden-page.ts`.
- `app/(business)/[businessSlug]/settings/support/page.tsx`.

### 8.2 Brand assets and fonts

- `BrandWordmark` currently renders the literal `Requo`. Replace it with
  `identity.productName` or a configured logo URL.
- `BrandMark` currently uses the Requo glyph. Support:
  - `identity.logoUrl` — image URL;
  - `identity.logoMode = "glyph" | "none" | "image"`;
  - default `glyph` only when the product name is Requo (Cloud), `none` for
    self-hosted unless configured.
- `public/brand/*` assets remain the Cloud defaults. Self-hosters can mount
  or replace them.
- The ApfelGrotezk font files are a brand asset. Confirm their license and
  document that self-hosters must supply a licensed font. Provide a fallback
  stack (`Geist`, `Inter`, system UI) when no brand font is configured.
- `REQUO_BRAND_FONT=apfel|none|custom` with `REQUO_BRAND_FONT_URL` for custom
  fonts. If Next.js local font loading makes runtime switching impractical,
  document that the font is selected at build time.

### 8.3 Legal pages

A self-hosted install must not present Requo's legal claims as its own. Add a
legal mode:

| Mode | Behavior |
| --- | --- |
| `requo` | Current Requo Cloud pages (default in Cloud) |
| `generic` | Renders configured identity with generic structure; operator must review |
| `external` | Redirects or links to operator-provided `REQUO_TERMS_URL`, `REQUO_PRIVACY_URL`, `REQUO_DPA_URL`, `REQUO_SECURITY_URL` |

Recommended self-hosted default: `external`. If a URL is missing, render a
clear "not configured" page with the support email instead of fake legal text.

The subprocessors page is especially important: a self-hosted install uses
different providers. Either hide it in `external` mode or populate it from
`REQUO_SUBPROCESSORS` JSON. Do not ship Requo's vendor list as if it were the
operator's.

### 8.4 Email identity

- Default sender name derives from `identity.productName`:
  `"<Product> Notifications <notifications@<EMAIL_DOMAIN>>"`.
- `EMAIL_DOMAIN` has no production default in self-hosted mode. If an email
  driver is configured and `EMAIL_DOMAIN`/`EMAIL_FROM_DEFAULT` is missing,
  fail with a clear setup error.
- Keep the per-type sender overrides (`EMAIL_FROM_QUOTES`, etc.).
- Email templates should use the business name and product name, not Requo.
  Audit `lib/email/transactional.ts` for hardcoded product copy.
- Keep `X-Requo-Idempotency-Key` as an internal header or rename it to a
  neutral `X-Idempotency-Key`; either way, document it as internal.

### 8.5 Auth copy and social providers

- Replace `Requo` in `app/(auth)/*` metadata and `auth-shell.tsx` with
  `identity.productName`.
- `features/auth/components/social-auth-buttons.tsx` currently renders a
  Google button. Make the provider list config-driven:
  - `AUTH_SOCIAL_PROVIDERS=google` or a JSON array;
  - render buttons only for configured providers;
  - update `trustedProviders` from the same list.
- Email/password remains the default and always works.

---

## 9. Plans, limits, pricing, and entitlements

### 9.1 Entitlement policy

Current behavior:

- Cloud with billing: `plans` policy; stored plan tiers enforce limits.
- Self-hosted without billing: `full` policy; all features available.

Add `REQUO_ENTITLEMENT_POLICY=full|plans` so an operator can enforce limits
without enabling billing. Default:

- Cloud: `plans`.
- Self-hosted: `full`.

Document that manually assigning plans in `full` mode has no effect on
entitlements.

### 9.2 Limits

Move `planUsageLimits` to `config/plans.json`. Support partial overrides:

```env
REQUO_PLAN_LIMITS='{"free":{"membersPerBusiness":3},"pro":{"liveServicesPerBusiness":25}}'
```

Rules:

- keys must be known `usageLimitKeys`;
- values are positive integers or `null` (unlimited);
- missing keys fall back to defaults;
- `trialDays` is validated as a positive integer.

### 9.3 Pricing and billing

- `app/(marketing)/pricing` and `app/pricing.md` already return 404 when
  billing is disabled. Keep that gate and add a marketing-feature gate.
- In-app upgrade prompts should not render when `features.billing` is false.
  Audit `features/entitlements/*`, `features/billing/*`, and settings pages
  for unconditional upgrade copy.
- For operators who enable Polar with their own products, add
  `REQUO_PLAN_PRICES` JSON to override the display price table, or document
  that the built-in table is Requo Cloud's and must be replaced. The checkout
  amount comes from the provider's product configuration; the local table is
  display and `/pricing.md` only.
- Keep the currency list and formatters; they are generic.

### 9.4 Copy derivation

`lib/plans/catalog.ts` currently hardcodes AI draft allowance labels such as
"About 50 AI quote drafts per month". Derive these labels from
`aiWeightedCreditsPerMonth` and the quote-draft weight so config changes
cannot drift from copy. Keep the plan names/descriptions for Cloud; for
self-hosted with `plans`, generate neutral labels.

---

## 10. Marketing and legal surface gating

### 10.1 Route matrix

| Route | Cloud | Self-hosted default | Config |
| --- | --- | --- | --- |
| `/` marketing homepage | Render | Redirect to `/login` or minimal landing | `features.marketing` |
| `/features/*` | Render | 404/redirect | `features.marketing` |
| `/solutions/*` | Render | 404/redirect | `features.marketing` |
| `/compare/*` | Render | 404/redirect | `features.marketing` |
| `/guides/*` | Render | 404/redirect | `features.marketing` |
| `/about` | Render | 404/redirect | `features.marketing` |
| `/pricing` | Render | 404 (billing disabled) | `features.billing` |
| `/terms` | Render | External URL or generic | `features.legalMode` |
| `/privacy` | Render | External URL or generic | `features.legalMode` |
| `/refund-policy` | Render | External URL or generic | `features.legalMode` |
| `/security` | Render | External URL or generic | `features.legalMode` |
| `/subprocessors` | Render | External URL or hidden | `features.legalMode` |
| `/legal/dpa` | Render | External URL or generic | `features.legalMode` |
| `/login`, `/signup`, `/onboarding` | Render | Render | always |
| `/llms.txt`, `/sitemap.xml`, `/robots.txt` | Marketing URLs | Product/legal URLs only | derived |

### 10.2 Implementation

- Add a `features.marketing` flag resolved from
  `REQUO_MARKETING_ENABLED` (default `false` for self-hosted).
- Gate route groups with a small server helper or `proxy.ts` redirects. Prefer
  a layout-level `notFound()` for route groups where possible; use redirects
  for `/`.
- Do not delete marketing code. Cloud still needs it.
- Update the footer/nav to render only enabled links.
- Update `app/sitemap.ts`, `app/robots.ts`, and `app/llms.txt/route.ts` to
  omit gated routes and use the configured product name.
- Add a minimal self-hosted landing page at `/` when marketing is disabled:
  product name, one-sentence description, "Sign in" and "Create account".
  Do not show Cloud pricing or comparisons.

### 10.3 Legal mode

- `external` is the safest self-hosted default. Render a page that says the
  operator must provide the document, with a support link.
- `generic` is convenient but must carry a clear "operator must review"
  notice; do not present it as legal advice.
- `requo` remains the Cloud default.
- `REQUO_SUBPROCESSORS` JSON can populate a real list for operators who want
  it; otherwise hide the page in `external` mode.

---

## 11. Integrations, CSP, health, and operations

### 11.1 CSP

`lib/security/csp.ts` hardcodes:

- `https://challenges.cloudflare.com`
- `https://va.vercel-scripts.com`

Change:

- Keep Turnstile origins conditional on their env vars where possible.
- Keep Turnstile's fixed origin only if the widget can be enabled after build;
  otherwise derive from config.
- Add configurable extra origins:
  `REQUO_CSP_SCRIPT_SRC`, `REQUO_CSP_CONNECT_SRC`, `REQUO_CSP_FRAME_SRC`,
  `REQUO_CSP_STYLE_SRC`, `REQUO_CSP_IMG_SRC`.
- Validate origins: `https:` for script/style/frame/img; `https:`/`wss:` for
  connect; no `*`, no `data:` unless explicitly allowed.
- Document the security review requirement for new origins in
  `docs/security/SECURITY.md`.

### 11.2 Analytics and speed insights

- Render `@vercel/analytics` and `@vercel/speed-insights` only when
  `features.analytics === "vercel"` or `process.env.VERCEL === "1"`.
- Self-hosted default: `none`.
- Do not add a generic analytics abstraction in this plan; document how to
  add a script via CSP and a small component if needed.

### 11.3 Health checks and admin config

- Replace hardcoded vendor labels with generic categories:
  `database`, `storage`, `email`, `ai`, `jobs`, `cache`, `billing`, `push`.
- Each check reports `pass|fail|warn|skip` and a safe message.
- AI health reports configured provider IDs and model counts, not vendor
  marketing names.
- Admin config matrix derives rows from resolved config.
- Add a read-only "Resolved configuration" panel showing:
  - deployment mode;
  - configured drivers;
  - AI provider IDs and model counts;
  - feature flags;
  - identity summary;
  - build fingerprint.
- Never show secrets.

### 11.4 Inngest

- Add `INNGEST_APP_ID` default `requo`.
- Add `INNGEST_BASE_URL` for self-hosted Inngest servers if the SDK supports
  it; otherwise document the supported deployment path.
- Update `lib/inngest/client.ts` to use the configured ID.

### 11.5 Cron

- `vercel.json` is Vercel-specific. Keep it for Cloud.
- Document the five cron routes and provide curl examples / a systemd timer /
  a Kubernetes CronJob example for self-hosters.
- Do not add a scheduler dependency to the app.

### 11.6 Cache and rate limits

- Upstash-compatible REST is the only remote cache today. Keep the optional
  fallback behavior.
- Document that a self-hosted install can run without Redis, with reduced
  rate-limit durability.
- A generic Redis TCP driver is a separate change; do not include it in this
  plan's critical path.

### 11.7 Email provider quotas

- Keep the vendor-specific quota adapters; they are adapters, not
  configuration.
- Render quota cards only for configured providers.
- For SMTP, show configuration status instead of a quota API (already done in
  #208).
- Make labels derive from the provider adapter, not a separate hardcoded list.

---

## 12. Phase plan

Each phase is independently reviewable. Sizes are rough and assume one
engineer familiar with the codebase.

### Phase 0 — Configuration foundation and guardrails

**Size:** S (2–3 days) · 1 PR
**Depends on:** nothing (branch from `main` after the current stack lands)

**Goal:** Introduce the config loader and validation without changing
behavior.

**Work:**

1. Add `lib/config/schema.ts`, `load.ts`, `index.ts`.
2. Add `config/requo.config.example.json`.
3. Add `REQUO_CONFIG_FILE` and section-level inline env parsing.
4. Add `npm run config:check` and `npm run config:print`.
5. Add `scripts/audit-configurability.ts` (report-only):
   - `Requo` literals outside `config/`, docs, tests;
   - model ID literals outside `config/`, tests;
   - vendor names in admin/health UI.
6. Add `docs/engineering/configuration.md` (or extend self-hosting docs).
7. Add unit tests for precedence, validation, and redaction.

**Acceptance:**

- Defaults resolve to the current behavior.
- `npm run check`, `npm run test`, and `npm run build` pass.
- Invalid config fails with a field-level error.
- `config:print` never prints a secret.

**Risks:** importing `lib/config` from client code. Mitigation: `server-only`
and a lint/audit rule.

---

### Phase 1 — AI data out of code

**Size:** M–L (4–6 days) · 1–2 PRs
**Depends on:** Phase 0

**Goal:** Make the model catalog and routing order configurable while keeping
current defaults.

**Work:**

1. Move `BASE_CATALOG` to `config/ai.catalog.json` verbatim.
2. Move `ROUTING_PROFILES` to the same file or `config/ai.routing.json`.
3. Add Zod schemas for `ModelEntry`, providers, routing, embeddings, and
   extraction.
4. Rewrite `lib/ai/catalog.ts` as a loader/validator.
5. Rewrite `lib/ai/routing-profiles.ts` as a loader/validator.
6. Consolidate `EXTRACTION_MODEL_IDS`.
7. Derive `KNOWN_CATALOG_PROVIDERS` and drift prefixes from config.
8. Update `model-options.ts` to derive provider/model lists.
9. Update `capacity-selector.ts` accounting.
10. Update `lib/admin/health-checks.ts` and admin AI pages.
11. Add config tests, including a snapshot that the defaults match the old
    values.
12. Keep `AI_RPM_*` overrides working.

**Acceptance:**

- Setting a full catalog replaces built-in models and routing.
- Setting only `AI_CUSTOM_*` keeps current behavior.
- `check:models` validates the configured catalog.
- Invalid routing references fail at boot.
- Cloud defaults are byte-identical.

**Risks:** type widening for provider names. Mitigation: introduce
`AiProviderId = string` plus runtime guards; keep `AiProviderName` as a
deprecated alias for built-ins during the transition.

---

### Phase 2 — Provider registry and generic endpoints

**Size:** M (3–5 days) · 1 PR
**Depends on:** Phase 1

**Goal:** Support multiple generic OpenAI-compatible providers without code
changes.

**Work:**

1. Add `ai.providers` config and `AI_PROVIDERS`.
2. Build the registry dynamically:
   - `openai-compatible` via `createOpenAICompatible`;
   - built-in SDK adapters for `google`, `groq`, `openrouter`, `cloudflare`.
3. Support multiple custom providers (not just `custom`).
4. Validate provider IDs, base URLs, headers, and `apiKeyEnv`.
5. Reject arbitrary custom providers in Cloud mode.
6. Update admin UI to list configured providers/models.
7. Add tests for provider resolution, missing keys, and Cloud rejection.

**Acceptance:**

- A self-hoster can configure OpenAI, Ollama, and a gateway simultaneously.
- Models route across providers by configured order.
- A missing key disables that provider with a clear message, or fails boot if
  a routed model requires it (choose and document one behavior; recommend
  fail boot when a routed model references an unconfigured provider).

---

### Phase 3 — Identity, brand, legal, and email

**Size:** M–L (5–7 days) · 2 PRs
**Depends on:** Phase 0

**Goal:** A self-hosted install can present its own identity without code
edits.

**Work:**

1. Add `identity` schema and env aliases.
2. Replace constants in `lib/seo/site.ts`, `features/legal/config.ts`,
   `lib/security/security-txt.ts`.
3. Update metadata, structured data, sitemap, robots, `llms.txt`, OG images,
   and auth metadata.
4. Update `BrandMark`/`BrandWordmark` to use configured name/logo.
5. Add `legalMode` and external legal URL support.
6. Update email sender defaults and audit email copy.
7. Add `REQUO_SUBPROCESSORS` or hide the page in external mode.
8. Document brand asset/font licensing and fallback behavior.
9. Add tests that a custom identity renders and no `Requo` string appears in
   self-hosted auth/legal/app shell output.

**Acceptance:**

- Setting `REQUO_PRODUCT_NAME`, emails, domain, and legal URLs changes the
  app shell, metadata, auth pages, security.txt, and email sender.
- No Requo legal claims are rendered in `external` mode.
- Build-time branding behavior is documented.

**Risks:** static metadata/OG images bake values at build time. Mitigation:
document rebuild requirements and add a build fingerprint check.

---

### Phase 4 — Marketing and legal surface gating

**Size:** M (3–5 days) · 1–2 PRs
**Depends on:** Phase 3

**Goal:** Self-hosted installs do not ship Requo Cloud marketing.

**Work:**

1. Add `features.marketing` with a self-hosted default of `false`.
2. Gate `/`, `/features/*`, `/solutions/*`, `/compare/*`, `/guides/*`,
   `/about`, and `/pricing`.
3. Add a minimal self-hosted landing page.
4. Update nav/footer to render only enabled links.
5. Update sitemap/robots/llms.txt.
6. Keep legal routes but route them through `legalMode`.
7. Add redirect/404 tests for the route matrix.
8. Document how to enable the full marketing site if desired.

**Acceptance:**

- A default self-hosted install shows no Requo pricing, comparisons, guides,
  or solutions pages.
- Legal pages either redirect to configured URLs or render a clear
  "not configured" notice.
- Cloud behavior is unchanged.

**Risks:** route-level gating can conflict with static generation. Test the
production build and the self-hosted build separately.

---

### Phase 5 — Plans, limits, pricing, and entitlements

**Size:** M (3–5 days) · 1 PR
**Depends on:** Phase 0; coordinate with Phase 4 for pricing routes

**Goal:** Operators can adjust limits and self-hosted installs never show
Cloud pricing.

**Work:**

1. Move `planUsageLimits` and `PRO_TRIAL_DAYS` to `config/plans.json`.
2. Add `REQUO_PLAN_LIMITS` and `REQUO_TRIAL_DAYS`.
3. Add `REQUO_ENTITLEMENT_POLICY=full|plans`.
4. Derive AI draft allowance copy from limits.
5. Audit upgrade prompts for unconditional rendering.
6. Add `REQUO_PLAN_PRICES` or document the display-price limitation.
7. Add tests for limit overrides, unlimited values, and invalid keys.

**Acceptance:**

- An operator can raise or remove a limit without code edits.
- `full` mode bypasses limits; `plans` mode enforces them.
- Self-hosted billing-disabled installs show no pricing or upgrade UI.
- Cloud defaults are unchanged.

---

### Phase 6 — Integrations, CSP, health, and operations

**Size:** S–M (3–4 days) · 1 PR
**Depends on:** Phase 0

**Goal:** Remove vendor assumptions from CSP, health, analytics, and admin.

**Work:**

1. Add CSP extra-origin config with validation.
2. Gate Vercel Analytics/Speed Insights.
3. Derive health checks and admin config rows from resolved config.
4. Add `INNGEST_APP_ID` and document `INNGEST_BASE_URL`.
5. Update email quota UI to show configured providers only.
6. Document cron alternatives for non-Vercel hosts.
7. Add a read-only resolved-config panel.
8. Add tests for CSP origin validation and health output.

**Acceptance:**

- A self-hosted install with no Turnstile/Sentry/Vercel env does not
  advertise those origins.
- Health checks report generic categories and configured status.
- Admin config shows no secrets.
- Inngest app ID is configurable.

---

### Phase 7 — Embeddings and extraction agnosticism

**Size:** M–L (5–8 days) · 2 PRs
**Depends on:** Phase 1; can be deferred

**Goal:** Remove the Gemini requirement for embeddings and make extraction
capability-aware.

**Work:**

1. Add `ai.embeddings` config and provider resolution.
2. Add OpenAI-compatible embeddings.
3. Add embedding metadata columns and a backfill script/job.
4. Update retrieval to skip mismatched vectors.
5. Define extraction adapter capabilities.
6. Keep Gemini; add OpenAI-compatible text/vision where feasible.
7. Disable AI extraction clearly when no capable provider exists.
8. Add migration, backfill, and retrieval tests.

**Acceptance:**

- A self-hoster with only an OpenAI-compatible provider can use semantic
  retrieval.
- Changing embedding dimensions does not corrupt retrieval; mismatched rows
  fall back to lexical until backfilled.
- Extraction either works with a capable provider or is clearly disabled.

**Risks:** embedding dimension changes are operationally sensitive. Mitigate
with additive metadata, dual-read, and a documented backfill before cleanup.

---

### Phase 8 — Documentation, seed, guardrails, and release

**Size:** S–M (3–4 days) · 1–2 PRs
**Depends on:** Phases 0–6 (and 7 if included)

**Goal:** Make the new surface discoverable and prevent regression.

**Work:**

1. Add `docs/engineering/configuration.md` (or split into
   `docs/self-hosting/configuration.md`, `ai.md`, `branding.md`,
   `legal.md`).
2. Update `docs/self-hosting.md` with the new env and config file.
3. Update `docs/setup/ai-provider-limits.md` to describe config-driven
   catalogs.
4. Update `.env.example` with the new variables and comments.
5. Update `docs/README.md` index and the stale Next.js version.
6. Add a self-hosted example config and a minimal `.env.example`.
7. Add `SEED_PROFILE=none|demo` and document demo data.
8. Turn `audit-configurability` from report-only to enforcing for selected
   paths.
9. Add a CI job that builds with `REQUO_DEPLOYMENT_MODE=self-hosted` and a
   custom identity, no billing/AI keys.
10. Add release notes and a migration guide for existing self-hosters.

**Acceptance:**

- A new self-hoster can follow the docs from clone to running app without
  reading source.
- CI catches reintroduced Requo literals in self-hosted-critical paths.
- The self-hosted build passes `check`, tests, and smoke.

---

## 13. Test plan

### 13.1 Unit

- Config precedence: inline env > file > defaults.
- Schema validation: missing, invalid, unknown, and cross-reference errors.
- Secret redaction: `config:print` and error messages never include values.
- Identity getters: custom values and defaults.
- AI catalog parsing: duplicate IDs, unknown provider prefix, invalid routing
  reference, capability mismatch.
- Provider resolution: configured, missing key, disabled, Cloud rejection.
- Limits: partial overrides, `null` unlimited, unknown key.
- CSP origin validation.
- Legal mode resolution.

### 13.2 Integration

- Boot with a minimal self-hosted config.
- Render auth pages, app shell, legal pages, and emails with a custom
  identity; assert no `Requo` string in the output.
- AI call uses the configured model (mock provider) and does not fall back to
  a built-in model.
- `check:models` validates the configured catalog and skips missing keys.
- Embedding write/read stores and checks model/dimensions; mismatched vectors
  fall back to lexical.
- Extraction disabled message when no capable provider.
- Pricing/upgrade routes 404 when billing/marketing disabled.

### 13.3 E2E smoke

- Self-hosted mode with a custom product name and no AI keys: login, create
  an inquiry, view settings, see configuration messages where appropriate.
- Self-hosted mode with a mock OpenAI-compatible provider: Assistant and
  quote draft use the configured model.
- Marketing routes redirect/404 as configured.
- Legal external URLs redirect correctly.

### 13.4 CI matrix

| Job | Mode | Config |
| --- | --- | --- |
| Cloud defaults | `cloud` | Checked-in defaults, no override |
| Self-host minimal | `self-hosted` | Minimal env, local storage, SMTP mock, no AI |
| Self-host custom AI | `self-hosted` | Mock OpenAI-compatible provider + 2 models |
| Invalid config | `self-hosted` | Expected to fail with a clear error |

### 13.5 Guardrail audit

`scripts/audit-configurability.ts` checks:

- `Requo` literals in self-hosted-rendered paths (allowlist for Cloud-only
  marketing and docs).
- Model IDs outside `config/`, tests, and docs.
- Vendor names in admin/health UI outside adapter/config files.
- `requo.app` / `requo.io` literals outside Cloud defaults and docs.
- Hardcoded `EMAIL_DOMAIN` defaults.
- Direct `process.env` reads for AI model IDs.

Start report-only; enforce path-by-path as phases land.

---

## 14. Documentation plan

### New docs

- `docs/self-hosting/configuration.md` — full configuration reference,
  precedence, build-time vs runtime, examples.
- `docs/self-hosting/ai.md` — simple mode, full catalog, providers,
  routing, embeddings, extraction, drift check.
- `docs/self-hosting/branding.md` — identity, logo/font, auth copy, email
  sender, asset licensing.
- `docs/self-hosting/legal.md` — legal modes, external URLs, subprocessors.
- `docs/self-hosting/marketing.md` — marketing gating and custom landing.
- `docs/self-hosting/operations.md` — cron alternatives, Inngest, cache,
  analytics, health.

Alternatively, keep one `docs/self-hosting.md` and add focused sections; the
split is recommended once the content grows.

### Updated docs

- `docs/self-hosting.md` — new env, config file, self-hosted defaults.
- `docs/setup/ai-provider-limits.md` — config-driven catalog, no longer
  "single source of truth in `lib/ai/catalog.ts`".
- `.env.example` — new variables, grouped and commented.
- `docs/README.md` — add the new guides; fix the Next.js version.
- `docs/architecture/TRD.md` — configuration layer and AI data flow.
- `docs/security/SECURITY.md` — CSP extra origins, config file permissions,
  secret handling.
- `docs/technical-debt.md` — remove resolved items; add deferred ones.

### Examples

- `config/requo.config.example.json` — complete, commented in docs.
- `config/ai.catalog.minimal.json` — one OpenAI-compatible provider.
- `.env.self-hosted.example` — minimal boot.
- Docker Compose example for Postgres + app + Inngest (optional).

---

## 15. Rollout and compatibility

### 15.1 Sequencing with the current PR stack

The nine stacked PRs (#203–#211) are unmerged. Phase 0 can branch from
`main` after #203 lands; Phase 1 must land after #211 because both touch
`lib/ai/catalog.ts` and `lib/ai/routing-profiles.ts`. To avoid conflicts:

1. Land the current stack.
2. Branch `feat/config-foundation` from `main`.
3. Stack `feat/ai-catalog-config` on it.
4. Stack identity, marketing, plans, integrations, and embeddings in that
   order.

### 15.2 Backward compatibility

- No env changes are required for existing Cloud or self-hosted installs.
- Missing config uses checked-in defaults equal to current behavior.
- `AI_CUSTOM_*` keeps working.
- `REQUO_CONFIG_FILE` is optional.
- Deprecations (if any) get a release note and a migration window.

### 15.3 Cloud parity

- Snapshot tests assert the resolved default catalog, routing, limits, and
  prices match the pre-change values.
- Cloud production keeps its own config file; the repository defaults remain
  the reference.
- Do not change Cloud model order in the same PR that introduces the loader.

### 15.4 Rollback

- Config layer is additive; rollback is a revert of the phase PR.
- The AI catalog move is data-only; reverting restores the TypeScript data.
- The embedding metadata migration is additive; old code ignores the columns.
- Marketing gating is flag-based; set `REQUO_MARKETING_ENABLED=true` to
  restore the full site.

---

## 16. Effort and sequencing

| Phase | Size | Depends on | Can parallelize with |
| --- | --- | --- | --- |
| 0 — Config foundation | S (2–3 d) | current stack | — |
| 1 — AI data out of code | M–L (4–6 d) | 0 | 3 (identity) |
| 2 — Provider registry | M (3–5 d) | 1 | 4 (marketing gating) |
| 3 — Identity/brand/legal/email | M–L (5–7 d) | 0 | 1, 5 |
| 4 — Marketing/legal gating | M (3–5 d) | 3 | 2, 5 |
| 5 — Plans/limits/pricing | M (3–5 d) | 0 | 4 |
| 6 — Integrations/CSP/health | S–M (3–4 d) | 0 | 3, 5 |
| 7 — Embeddings/extraction | M–L (5–8 d) | 1 | 6 |
| 8 — Docs/guardrails/release | S–M (3–4 d) | 0–6 | — |

Total critical path: roughly **5–7 weeks** for one engineer, less with
parallel work. Phase 1 is the highest-value deliverable and should not be
blocked by the broader branding work.

---

## 17. Open decisions

These need a product/engineering decision before implementation. Recommended
defaults are in parentheses.

1. **AI config format.** Inline env JSON, mounted JSON file, or both?
   **Recommendation:** both; file for large catalogs, inline env for small
   overrides, with inline env winning per section.
2. **YAML/JSONC support.** The repo has no YAML parser. Add `yaml` for
   comment-friendly config, or stay JSON with documentation?
   **Recommendation:** stay JSON for zero new dependencies; add `yaml` only
   if operator feedback demands it.
3. **Generic providers.** One OpenAI-compatible endpoint or many?
   **Recommendation:** many, with provider IDs and `apiKeyEnv` references.
4. **Branding strategy.** Genericize all marketing copy or gate it for
   self-hosted?
   **Recommendation:** gate the Cloud marketing surface; keep one minimal
   self-hosted landing page.
5. **Legal mode default.** `external`, `generic`, or `requo` for self-hosted?
   **Recommendation:** `external`; never present Requo's legal claims as the
   operator's.
6. **Brand assets/font.** Ship the Requo glyph and ApfelGrotezk font to
   self-hosters?
   **Recommendation:** keep them as Cloud defaults; provide a neutral
   fallback and document licensing. Do not imply trademark permission.
7. **Embeddings/extraction timing.** Include in the first release or defer?
   **Recommendation:** defer to Phase 7; chat and quotes are the critical
   path, and embedding dimension changes need a backfill.
8. **Generic OAuth.** Add multiple social providers now?
   **Recommendation:** keep Google-only for the first release; email/password
   works. Add config-driven providers in a follow-up.
9. **Billing prices.** Make the display price table configurable?
   **Recommendation:** yes if self-hosted billing is supported; otherwise
   document that the built-in table is Cloud-only.
10. **Plan enforcement without billing.** Add `REQUO_ENTITLEMENT_POLICY`?
    **Recommendation:** yes; it is small and useful for operators who want
    quotas without payments.

---

## 18. Acceptance checklist

### Configuration foundation

- [ ] `lib/config` loads from inline env, file, and defaults.
- [ ] Invalid config fails at boot with field-level errors.
- [ ] `npm run config:check` and `config:print` work.
- [ ] Secrets never appear in config output or logs.

### AI

- [ ] The model catalog and routing order can be replaced without code edits.
- [ ] Multiple OpenAI-compatible providers are supported.
- [ ] Simple `AI_CUSTOM_*` mode still works.
- [ ] Cloud rejects arbitrary custom providers.
- [ ] `check:models` validates the configured catalog.
- [ ] Admin AI pages list configured models/providers only.
- [ ] No built-in model ID is used when a full catalog override is present.

### Identity and content

- [ ] Product name, company, emails, domain, logo, social links, and legal
      identity are configurable.
- [ ] Auth pages, app shell, metadata, sitemap, robots, `llms.txt`, and
      security.txt use configured identity.
- [ ] Email sender defaults to the configured product name.
- [ ] Self-hosted mode does not render Requo's marketing or legal claims by
      default.
- [ ] Legal external URLs work.
- [ ] Subprocessors are configurable or hidden.

### Plans and integrations

- [ ] Plan limits and trial days are configurable.
- [ ] `full` and `plans` entitlement policies work.
- [ ] Self-hosted billing-disabled installs show no pricing/upgrade UI.
- [ ] CSP extra origins are validated.
- [ ] Vercel analytics is opt-in.
- [ ] Health checks and admin config are generic and secret-free.
- [ ] Inngest app ID is configurable.
- [ ] Cron alternatives are documented.

### Quality

- [ ] `npm run check` passes.
- [ ] `npm run test` passes.
- [ ] `npm run test:integration` passes for config/DB/auth changes.
- [ ] `npm run build` passes for Cloud and self-hosted configs.
- [ ] `npm run test:e2e:smoke` passes for the self-hosted journey.
- [ ] Docs and `.env.example` match the implemented surface.
- [ ] A new self-hoster can boot from the docs without editing source.

---

## Appendix A — File-level inventory

| File | Hardcoding | Phase |
| --- | --- | --- |
| `lib/ai/catalog.ts` | Model entries, extraction IDs, provider list, neuron pool | 1 |
| `lib/ai/routing-profiles.ts` | Profile order, capability filters, reasoning | 1 |
| `lib/ai/registry.ts` | Provider SDK setup and base URLs | 2 |
| `lib/ai/model-options.ts` | Provider name union and labels | 1–2 |
| `lib/ai/embedding-constants.ts` | Embedding model and dimensions | 7 |
| `lib/ai/embeddings.ts` | Gemini-specific provider construction | 7 |
| `lib/ai/capacity-selector.ts` | Off-catalog embedding accounting | 1, 7 |
| `lib/ai/catalog-drift.ts` | Registry prefix allowlist | 1 |
| `lib/ai/config.ts` | Provider/model access | 1 |
| `lib/ai/types.ts` | Provider type re-exports | 1 |
| `lib/admin/health-checks.ts` | Vendor-specific checks/labels | 6 |
| `features/admin/components/system/admin-config-matrix.tsx` | Vendor labels | 6 |
| `lib/seo/site.ts` | Site identity and social links | 3 |
| `features/legal/config.ts` | Company, contact, legal claims | 3 |
| `lib/security/security-txt.ts` | Security email and policy URL | 3 |
| `components/shared/brand-wordmark.tsx` | `Requo` literal | 3 |
| `components/shared/brand-mark.tsx` | `aria-label` and glyph | 3 |
| `lib/brand/glyph.ts` | Requo glyph paths | 3 |
| `lib/email/senders.ts` | Default sender name/domain | 3 |
| `lib/env.ts` | `EMAIL_DOMAIN` default | 3 |
| `lib/auth/config.ts` | Google-only trusted provider | 3, 6 |
| `features/auth/components/social-auth-buttons.tsx` | Google-only UI | 3, 6 |
| `app/(auth)/*` | Requo metadata/copy | 3 |
| `app/llms.txt/route.ts` | Requo product copy | 3 |
| `app/sitemap.ts` | Marketing URLs | 4 |
| `app/robots.ts` | Host assumptions | 4 |
| `app/opengraph-image.tsx` | Brand image | 3 |
| `app/(marketing)/opengraph-image.tsx` | Brand image | 3 |
| `app/icon.svg` | Brand icon | 3 |
| `components/marketing/*` | Cloud marketing copy | 4 (gate) |
| `app/(marketing)/*` | Cloud marketing/legal copy | 4 (gate) |
| `app/pricing.md/route.ts` | Requo/Polar copy | 4–5 |
| `lib/plans/plans.ts` | Tiers, labels, trial days | 5 |
| `lib/plans/usage-limits.ts` | Plan limits | 5 |
| `lib/plans/catalog.ts` | Plan copy, FAQs, AI allowance labels | 5 |
| `lib/billing/plans.ts` | Price table | 5 |
| `lib/billing/currencies.ts` | Currency metadata | 5 (keep) |
| `lib/security/csp.ts` | Turnstile/Vercel origins | 6 |
| `app/layout.tsx` | Unconditional Vercel analytics | 6 |
| `lib/inngest/client.ts` | App ID `requo` | 6 |
| `vercel.json` | Vercel cron | 6 (document) |
| `lib/cache`, `lib/rate-limit` | Upstash-only transport | 6 (document) |
| `lib/email/provider-quotas.ts` | Vendor adapters | 6 (keep adapters, gate UI) |
| `scripts/seed.ts` | Demo content | 8 |
| `scripts/check-model-catalog.ts` | Built-in catalog validation | 1 |
| `docs/README.md` | Stale Next.js version | 8 |
| `.env.example` | Missing new variables | 8 |

---

## Appendix B — Minimal self-hosted environment

```env
# Deployment
REQUO_DEPLOYMENT_MODE=self-hosted
BETTER_AUTH_SECRET=replace-with-32-plus-random-characters
BETTER_AUTH_URL=https://quotes.example.com
DATABASE_URL=postgresql://requo:requo@localhost:5432/requo

# Storage
REQUO_STORAGE_DRIVER=local
LOCAL_STORAGE_ROOT=/var/lib/requo/storage

# Email
REQUO_EMAIL_DRIVER=smtp
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=quotes@example.com
SMTP_PASSWORD=replace-me
EMAIL_DOMAIN=example.com
EMAIL_FROM_DEFAULT=Acme Quotes <quotes@example.com>

# Identity
REQUO_PRODUCT_NAME=Acme Quotes
REQUO_COMPANY_NAME=Acme LLC
REQUO_SUPPORT_EMAIL=support@example.com
REQUO_PRIVACY_EMAIL=privacy@example.com
REQUO_SECURITY_EMAIL=security@example.com
REQUO_LEGAL_MODE=external
REQUO_TERMS_URL=https://example.com/terms
REQUO_PRIVACY_URL=https://example.com/privacy

# AI (simple mode)
AI_CUSTOM_BASE_URL=https://api.openai.com/v1
AI_CUSTOM_API_KEY=replace-me
AI_CUSTOM_MODEL=gpt-4.1-mini
AI_CUSTOM_TOOLS=true

# Jobs / cron
CRON_SECRET=replace-with-16-plus-random-characters
INNGEST_EVENT_KEY=
INNGEST_SIGNING_KEY=
```

---

## Appendix C — Validation rules summary

| Section | Rule | On failure |
| --- | --- | --- |
| Identity | Emails are valid addresses | Fail boot |
| Identity | URLs are absolute `https` | Fail boot |
| Identity | `legalMode` is known | Fail boot |
| Features | Flags are booleans | Fail boot |
| AI providers | Unique lowercase IDs | Fail boot |
| AI providers | `apiKeyEnv` matches env-name pattern | Fail boot |
| AI providers | `baseUrl` is `http(s)` without credentials | Fail boot |
| AI models | Unique `provider:model` IDs | Fail boot |
| AI models | Prefix refers to a configured provider | Fail boot |
| AI models | Quality 1–10, positive context/output | Fail boot |
| AI models | Quotas non-negative, dimensions known | Fail boot |
| AI routing | IDs exist in models | Fail boot |
| AI routing | Capability/quality constraints hold | Fail boot |
| AI routing | At least one route when AI enabled | Fail boot |
| Embeddings | Dimensions positive, provider supports embeddings | Fail boot |
| Limits | Keys are known, values positive or null | Fail boot |
| CSP | Origins are `https`/`wss`, no wildcards | Fail boot |
| Config | No secret-like keys (`apiKey`, `password`, `secret`) | Fail boot |

---

## Appendix D — Glossary

- **Agnostic / configurable:** a deployment decision that can be changed
  without editing application source.
- **Built-in default:** the checked-in value used when no override is
  supplied; matches current Requo Cloud behavior.
- **Catalog:** the set of model entries with capability, quota, and cost
  metadata.
- **Routing profile:** an ordered fallback list for one kind of work
  (Assistant, Agent, quote drafting, improvement, short text, extraction).
- **Provider:** an upstream AI API identified by a prefix such as `openai`,
  `google`, or `local`.
- **Simple mode:** a single OpenAI-compatible model configured through
  `AI_CUSTOM_*`.
- **Full catalog mode:** a complete replacement of models, providers, and
  routing through a config file or inline JSON.
- **Build-time identity:** values baked into static pages and
  `NEXT_PUBLIC_*` variables; changing them requires a rebuild.
- **Runtime integration config:** credentials and endpoints read at request
  time; changing them requires a restart.
- **Legal mode:** how `/terms`, `/privacy`, `/security`, `/subprocessors`,
  and `/legal/dpa` are rendered for a deployment.
