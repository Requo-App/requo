# Deployment configuration

Requo is configured through environment variables and, optionally, a mounted
JSON file. No application source edit is required to change a deployment
decision. Secrets stay in environment variables; config files only reference
them by name.

> **Build once per deployment.** Identity values that appear in statically
> generated pages or `NEXT_PUBLIC_*` variables are baked at build time.
> Integration credentials and most runtime values are read at request time and
> need only a process restart. Changing identity after a build requires a
> rebuild. `GEO_COUNTRY_HEADER` is also read at build time for the `/pricing`
> cache `Vary` header, so set it before building as well as at runtime.
> `npm run config:check` prints a public brand fingerprint so a build can be
> compared with the runtime config.
>
> Legal page bodies and client/edge surfaces that read `legalConfig` directly
> from environment variables do not see mounted config-file identity overrides;
> mirror those values in env. Brand-font selection is not yet wired into the
> root layout; see [branding](./branding.md#fonts).

## Precedence

Highest precedence first:

1. **Inline environment values** (single values or JSON in `REQUO_*_JSON`)
2. **Mounted file** (`REQUO_CONFIG_FILE`, optionally `REQUO_AI_CONFIG_FILE`)
3. **Checked-in defaults** under `config/`

A value in a higher source overrides only that key; missing keys fall through.
Cloud defaults reproduce the behavior Requo Cloud had before this surface was
introduced.

## Checking configuration

```bash
npm run config:check   # validate, print a redacted summary and fingerprint
npm run config:print   # print the redacted resolved configuration
```

Invalid configuration fails validation with a field-level error when the app
first resolves configuration (for example on the first request or job). Run
`npm run config:check` before starting or deploying to validate eagerly; it
also prints a redacted summary and fingerprint. Unknown keys fail by default;
set `REQUO_CONFIG_STRICT=0` to silently drop them. Secrets are never printed —
`config:print` reports only whether a referenced key is configured.

## Sections

### Identity

| Env | Default (Cloud) | Purpose |
| --- | --- | --- |
| `REQUO_PRODUCT_NAME` | `Requo` | App shell, auth copy, metadata, emails |
| `REQUO_COMPANY_NAME` | `Requo` | Legal/footer identity |
| `REQUO_LEGAL_ENTITY` | `Requo` | Contracts, legal pages |
| `REQUO_TAGLINE`, `REQUO_DESCRIPTION` | current copy | Metadata, landing, `llms.txt` |
| `REQUO_SUPPORT_EMAIL`, `REQUO_PRIVACY_EMAIL`, `REQUO_SECURITY_EMAIL` | `@requo.app` | Contact and `security.txt` |
| `REQUO_HELP_CENTER_URL` | `https://docs.requo.app` | Docs link; `none` hides it |
| `REQUO_SOCIAL_LINKS` | five URLs (JSON array) | Organization `sameAs`, footer |
| `REQUO_DOMAIN` | `https://requo.app` | Canonical domain |
| `REQUO_LOGO_URL`, `REQUO_LOGO_MODE` | built-in glyph | Brand mark (`glyph`/`image`/`none`) |
| `REQUO_ICON_URL`, `REQUO_OG_IMAGE_URL` | generated | Metadata icons/OG |
| `REQUO_BRAND_FONT` | `apfel` | Not wired into the layout yet; currently bundled ApfelGrotezk |
| `REQUO_LEGAL_MODE` | `requo` | `requo` / `generic` / `external` |
| `REQUO_TERMS_URL`, `REQUO_PRIVACY_URL`, `REQUO_DPA_URL`, `REQUO_SECURITY_URL` | unset | External legal documents |
| `REQUO_LEGAL_ADDRESS`, `REQUO_LEGAL_COUNTRY`, `REQUO_GOVERNING_LAW`, `REQUO_VENUE`, `REQUO_LEGAL_EFFECTIVE_DATE` | current | Legal pages |
| `REQUO_SUBPROCESSORS` | Requo's list (JSON) | Subprocessor table |
| `NEXT_PUBLIC_REQUO_PRODUCT_NAME` | `Requo` | Build-time client brand fallback |

**Self-hosted defaults** are neutral: product name `Service Hub`, support at
`example.com`, no social links, no brand glyph, `legalMode: external`. Set at
least `REQUO_PRODUCT_NAME` and `REQUO_SUPPORT_EMAIL` to avoid shipping neutral
placeholder branding, and provide legal URLs or accept the "not configured"
pages.

### Features

| Env | Cloud | Self-hosted | Purpose |
| --- | --- | --- | --- |
| `REQUO_MARKETING_ENABLED` | `true` | `false` | Cloud marketing pages |
| `REQUO_BILLING_ENABLED` | `true` | `false` | Pricing/checkout UI |
| `REQUO_AI_ENABLED` | `true` | `true` | AI surfaces |
| `REQUO_IMPORTER_EXTRACTION_ENABLED` | `true` | `true` | AI-assisted import |
| `REQUO_ANALYTICS` | `none` | `none` | Only `none` is supported; no analytics scripts render |
| `REQUO_LEGAL_MODE` | `requo` | `external` | Legal page behavior |

See [marketing](./marketing.md) and [legal](./legal.md) for the route matrix.

### AI

See [ai.md](./ai.md). Values are loaded from `config/ai.catalog.json` and can
be replaced with `REQUO_AI_CONFIG_FILE` or inline `AI_MODEL_CATALOG`,
`AI_ROUTING_PROFILES`, and `AI_PROVIDERS` JSON. The legacy `AI_CUSTOM_*` simple
mode keeps working unchanged.

### Limits

| Env | Default | Purpose |
| --- | --- | --- |
| `REQUO_TRIAL_DAYS` / `NEXT_PUBLIC_REQUO_TRIAL_DAYS` | `14` | Pro trial length |
| `REQUO_PLAN_LIMITS` | current limits (JSON) | Per-tier overrides |
| `REQUO_ENTITLEMENT_POLICY` | billing-derived | `full` or `plans` |

`REQUO_PLAN_LIMITS` accepts partial overrides; `null` means unlimited:

```bash
REQUO_PLAN_LIMITS='{"pro":{"liveServicesPerBusiness":25,"membersPerBusiness":null}}'
```

`full` bypasses all plan limits (self-hosted default without billing).
`plans` enforces stored/configured limits. Manually assigning a plan has no
effect on entitlements in `full` mode.

### Integrations

| Env | Default | Purpose |
| --- | --- | --- |
| `REQUO_CSP_SCRIPT_SRC` | empty | Extra script origins (https only) |
| `REQUO_CSP_CONNECT_SRC` | empty | Extra connect origins (https/wss) |
| `REQUO_CSP_FRAME_SRC`, `REQUO_CSP_STYLE_SRC`, `REQUO_CSP_IMG_SRC` | empty | Extra origins |
| `AUTH_SOCIAL_PROVIDERS` | `google` if keys set | Social login buttons |
| `INNGEST_APP_ID` | `requo` | Isolate installs sharing an Inngest account |
| `INNGEST_BASE_URL` | provider default | Self-hosted Inngest server |

CSP origins must be absolute `https:` (or `wss:` for connect). Wildcards,
`data:` and `unsafe-eval` are rejected. See
[operations](./operations.md) for cron, cache, and health details.

## Config file example

`config/requo.config.example.json` documents every section. Mount it with:

```bash
REQUO_CONFIG_FILE=/etc/requo/requo.config.json
```

Keep the file readable by the application user but not writable by the web
process.
