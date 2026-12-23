# Deployment configuration

Requo is configured through environment variables and, optionally, a mounted
JSON file. No application source edit is required to change a deployment
decision. Secrets stay in environment variables; config files only reference
them by name.

> **Runtime identity, build-time assets.** Product identity, legal pages,
> metadata, `robots.txt`, `sitemap.xml`, `llms.txt`, browser public settings
> (`NEXT_PUBLIC_*`), and security/CSP origins are resolved at process start
> from the environment or mounted config file. Changing them needs a process
> restart, not a rebuild. `GEO_COUNTRY_HEADER` remains build-time because the
> `/pricing` cache `Vary` header is generated in `next.config.ts`, so set it
> before building as well as at runtime. `npm run config:check` prints a public
> brand fingerprint for comparing resolved configurations.
>
> Brand-font selection is not yet wired into the root layout; see
> [branding](./branding.md#fonts).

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
| `REQUO_DOMAIN` | `https://requo.app` | Canonical domain (self-hosted allows `http` or `https`; Cloud requires `https`) |
| `REQUO_LOGO_URL`, `REQUO_LOGO_MODE` | built-in glyph | Brand mark (`glyph`/`image`/`none`) |
| `REQUO_ICON_URL`, `REQUO_OG_IMAGE_URL` | generated | Metadata icons/OG |
| `REQUO_BRAND_FONT` | `apfel` | Not wired into the layout yet; currently bundled ApfelGrotezk |
| `REQUO_LEGAL_MODE` | `requo` | `requo` / `generic` / `external` |
| `REQUO_TERMS_URL`, `REQUO_PRIVACY_URL`, `REQUO_DPA_URL`, `REQUO_SECURITY_URL` | unset | External legal documents |
| `REQUO_LEGAL_ADDRESS`, `REQUO_LEGAL_COUNTRY`, `REQUO_GOVERNING_LAW`, `REQUO_VENUE`, `REQUO_LEGAL_EFFECTIVE_DATE` | current | Legal pages |
| `REQUO_HOSTING_PROVIDER`, `REQUO_STORAGE_PROVIDER`, `REQUO_PAYMENT_PROVIDER` | current providers | Legal/security page provider labels |
| `REQUO_SUBPROCESSORS` | Requo's list (JSON) | Subprocessor table |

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
| `REQUO_SIGNUP_MODE` | `open` | `invite-only` | `open`, `invite-only`, or `closed`. The first self-hosted account is always admitted as admin. |

See [marketing](./marketing.md) and [legal](./legal.md) for the route matrix.

### AI

See [ai.md](./ai.md). Values are loaded from `config/ai.catalog.json` and can
be replaced with `REQUO_AI_CONFIG_FILE` or inline `AI_MODEL_CATALOG`,
`AI_ROUTING_PROFILES`, and `AI_PROVIDERS` JSON. The legacy `AI_CUSTOM_*` simple
mode keeps working unchanged.

### Limits

| Env | Default | Purpose |
| --- | --- | --- |
| `REQUO_TRIAL_DAYS` | `14` | Pro trial length |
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
| `REQUO_HSTS_INCLUDE_SUBDOMAINS` | empty | Set `true` on self-hosted to add `includeSubDomains; preload` to HSTS; Cloud always sends the strict header |
| `REQUO_BROWSER_WS_ENDPOINT` | empty | Optional `ws://` or `wss://` Playwright browser-server endpoint for Node PDF/PNG exports (Compose `--profile browser` uses `ws://browser:3000/`). When unset, the slim image returns a printable unavailable response; local development falls back to installed Chromium. |
| `AUTH_SOCIAL_PROVIDERS` | `google` if keys set | Social login buttons |
| `REQUO_JOBS_DRIVER` | `postgres` self-hosted, `inngest` Cloud | Background jobs driver: built-in PostgreSQL worker or Inngest |
| `REQUO_JOBS_WORKER_IN_APP` | `1` | Set `0` to disable the in-app PostgreSQL worker when running dedicated worker containers |
| `INNGEST_APP_ID` | `requo` | Cloud / Inngest driver only: isolate installs sharing an Inngest account |
| `INNGEST_BASE_URL` | provider default | Cloud / Inngest driver only: Inngest server URL (self-hosted allows `http` or `https`; Cloud requires `https`) |
| `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | empty | Cloud / Inngest driver only: Inngest credentials. Not required for the built-in PostgreSQL worker |

CSP origins must be absolute `https:` (or `wss:` for connect). Wildcards,
`data:` and `unsafe-eval` are rejected. The policy and HSTS header are built
per request in `proxy.ts` from runtime environment values, so changing origins
or HSTS options needs a process restart rather than a rebuild. HSTS is omitted
outside production; self-hosted sends `max-age=63072000` unless
`REQUO_HSTS_INCLUDE_SUBDOMAINS=true` opts in, while Cloud sends
`includeSubDomains; preload`. See
[operations](./operations.md) for cron, cache, and health details.

## Config file example

`config/requo.config.example.json` documents every section. Mount it with:

```bash
REQUO_CONFIG_FILE=/etc/requo/requo.config.json
```

Keep the file readable by the application user but not writable by the web
process.
