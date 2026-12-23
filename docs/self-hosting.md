# Requo Self-Hosted

Requo is one open-source application (AGPL-3.0-only) with two deployment
modes. The same public repository and the same application support both.

- **Requo Cloud** is the managed service at <https://requo.app>. It includes
  the hosted subscription plans (Free, Pro, Business), Polar checkout, billing
  webhooks, and Cloud plan entitlements.
- **Requo Self-Hosted** is an independent installation operated by you. It
  includes the Requo product without a Requo Cloud account, subscription,
  pricing page, checkout, billing portal, or license check.

The supported self-host path is the production Docker Compose stack. It runs
PostgreSQL, one-off migrations, and the app (which runs background jobs
in-process), plus optional Caddy, browser, and worker services. You do not need
to clone the repository.

## Quick start with Docker Compose

Requirements:

- Docker Engine with the Compose plugin (`docker compose`)
- Outbound HTTPS access to pull container images
- A hostname and TLS termination for a production deployment (the optional
  Caddy profile handles certificates for you)
- A local backup target for PostgreSQL and the storage volume

If you already cloned the repository, both files are already present. On a
clean server, download them:

```bash
curl -fsSLO https://raw.githubusercontent.com/Requo-App/requo/main/compose.production.yml
curl -fsSLO https://raw.githubusercontent.com/Requo-App/requo/main/.env.self-hosted.example
cp .env.self-hosted.example .env.self-hosted
```

Edit `.env.self-hosted` and set at least:

```env
REQUO_PUBLIC_URL=http://localhost:3000   # your public origin, no trailing slash
POSTGRES_PASSWORD=<letters-and-numbers-only>
BETTER_AUTH_SECRET=<openssl rand -base64 32>
REQUO_PRODUCT_NAME=Your Company
REQUO_SUPPORT_EMAIL=support@example.com
```

`REQUO_IMAGE` defaults to `ghcr.io/requo-app/requo:latest`. Pin a release tag
for predictable upgrades. Keep `.env.self-hosted` private; it contains secrets.

Start the stack:

```bash
docker compose --env-file .env.self-hosted -f compose.production.yml up -d
docker compose --env-file .env.self-hosted -f compose.production.yml ps
```

Compose waits for PostgreSQL to be healthy, runs `npm run db:migrate:strict`
from the same image in a one-off `migrate` container, then starts the app only
after migrations succeed. Named volumes keep PostgreSQL data and local storage
at `/data/storage`; background jobs run inside the app container using the
PostgreSQL-backed worker. The app is published on
`127.0.0.1:3000` by default so it is only reachable locally; set
`APP_PORT=3000` to expose it on all interfaces. `GET /api/health` reports
liveness for container and proxy probes.

Open `REQUO_PUBLIC_URL` in a browser. The first account created on a fresh
database becomes the installation admin. After that, `REQUO_SIGNUP_MODE`
defaults to `invite-only`, so new teammates need a pending email invite or an
invite link from Settings → Members. Without an email provider the Compose
stack defaults `AUTH_REQUIRE_EMAIL_VERIFICATION=false` so first-run sign-up
works; set it to `true` after configuring email.

### Automatic HTTPS with Caddy

Set `REQUO_PUBLIC_URL=https://your-hostname` and
`REQUO_HOST=your-hostname` in `.env.self-hosted`, point the hostname's DNS at
the server, then start the optional Caddy profile:

```bash
docker compose --env-file .env.self-hosted -f compose.production.yml \
  --profile caddy up -d
```

Caddy serves ports 80 and 443 and proxies to the app, setting `X-Real-IP` to
the direct peer address so the default self-hosted client IP header is
trustworthy. If you use another reverse proxy, keep it in front of
`127.0.0.1:3000` and forward `X-Real-IP` as well.

### Optional PDF and PNG exports

The self-hosted image is intentionally slim and does not include Chromium.
Inquiry/quote/invoice print views, CSV exports, and the rest of the app work
without a browser. Server-rendered PDF and PNG downloads use an optional
browser service:

1. Add `REQUO_BROWSER_WS_ENDPOINT=ws://browser:3000/` to `.env.self-hosted`.
2. Start the optional `browser` profile:

```bash
docker compose --env-file .env.self-hosted -f compose.production.yml \
  --profile browser up -d
```

The profile runs a Playwright server image. The app connects to it over the
Compose network. Without the endpoint configured, a PDF/PNG export returns a
clear "export unavailable" message with a button to open the print view, where
you can use the browser's print dialog. Caddy and the browser profile can be
enabled together with both `--profile` flags.

### Verification and logs

```bash
docker compose --env-file .env.self-hosted -f compose.production.yml logs -f app
docker compose --env-file .env.self-hosted -f compose.production.yml exec app \
  node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>r.text()).then(console.log)"
```

To stop the stack without losing data, run
`docker compose --env-file .env.self-hosted -f compose.production.yml down`.
Never pass `-v` unless you intend to delete the named volumes.

## Backups, restore, and upgrades

Compose stores persistent data in named volumes. With the default project
name `requo`, they are `requo_postgres-data` and `requo_storage-data` (confirm with
`docker volume ls`). Back up both the database and storage volume before
upgrades or other risky changes.

### Backup

Take a custom-format PostgreSQL dump:

```bash
docker compose --env-file .env.self-hosted -f compose.production.yml exec -T db \
  pg_dump -U requo -d requo --format=custom > "requo-$(date +%F).dump"
```

Back up local files from the storage volume (stop the app first for a
consistent copy):

```bash
docker run --rm -v requo_storage-data:/data:ro -v "$PWD:/backup" alpine:3.22 \
  tar czf "/backup/requo-storage-$(date +%F).tar.gz" -C /data .
```

Also store `.env.self-hosted` securely outside the server. If you enabled the
`browser` or `caddy` profiles, their volumes are caches/certificates; the
Caddy volumes can be recreated by issuing certificates again. Copy backups off
the host and test a restore regularly. If you use Supabase Storage, S3, or an
external database instead of the bundled services, back those up with your
provider's tooling.

### Restore

Restore into a fresh stack on the same server:

1. Stop the stack: `docker compose --env-file .env.self-hosted -f compose.production.yml down`
   (do not use `-v`).
2. Put the backup files on the server and start PostgreSQL only:
   `docker compose --env-file .env.self-hosted -f compose.production.yml up -d db`.
3. Prepare the database schema and roles, then replace it with the dump:

```bash
docker compose --env-file .env.self-hosted -f compose.production.yml \
  run --rm migrate
docker compose --env-file .env.self-hosted -f compose.production.yml exec -T db \
  pg_restore -U requo -d requo --clean --if-exists --no-owner < requo-YYYY-MM-DD.dump
```

4. Restore the storage volume into the existing volume:

```bash
docker run --rm -v requo_storage-data:/data -v "$PWD:/backup:ro" alpine:3.22 \
  sh -c 'tar xzf /backup/requo-storage-YYYY-MM-DD.tar.gz -C /data'
```

5. Start the stack with `up -d`, then check `/api/health`, sign in, and verify
   that inquiries, quotes, and uploaded files are present.

### Upgrade

1. Pin the current image tag in `.env.self-hosted` (`REQUO_IMAGE`) so you can
   return to it, and take database and storage backups.
2. Read the release notes or `CHANGELOG.md` for required setting changes and
   breaking changes.
3. Pull the new image and recreate the stack:

```bash
docker compose --env-file .env.self-hosted -f compose.production.yml pull
docker compose --env-file .env.self-hosted -f compose.production.yml up -d
```

Compose reruns the one-off `migrate` service from the new image before
starting the app. Watch `ps` and `logs` until the app is healthy. To migrate
ahead of the app switch (for example with multiple app instances), run
`docker compose --env-file .env.self-hosted -f compose.production.yml run --rm migrate`
before rolling app containers.

Migrations are forward-only. To roll back an upgrade, set `REQUO_IMAGE` to the
previous release and restore the pre-upgrade database dump if the new release
changed the schema; restore the storage backup too if files changed. Keep the
old and new images pinned until you have verified the rollback path.

## Configuration reference

Deployment decisions (identity, AI, limits, features, integrations) are
configured through environment variables and an optional mounted JSON file.
See [configuration](self-hosting/configuration.md) for precedence, validation,
and the full key reference; the focused guides cover
[AI](self-hosting/ai.md), [branding](self-hosting/branding.md),
[legal pages](self-hosting/legal.md),
[marketing gating](self-hosting/marketing.md), and
[operations](self-hosting/operations.md).

The mode is selected with `REQUO_DEPLOYMENT_MODE`:

```env
# cloud | self-hosted
REQUO_DEPLOYMENT_MODE=self-hosted
```

The value is independent of `NODE_ENV`. A production build can be either mode.
If the variable is missing, Requo keeps the historical **Cloud** behavior so
existing deployments do not change on upgrade. Requo Cloud sets it explicitly
to `cloud` in its Cloudflare Workers deployment; independent installations
should set it to `self-hosted`. The deployment mode is independent of the
host: see [Hosting targets](#hosting-targets).

## Hosting targets

Two hosts are first-class:

| Host | Role | Runtime |
| --- | --- | --- |
| Cloudflare Workers via OpenNext | Requo Cloud | Hyperdrive for PostgreSQL, Browser Run for Chromium exports, `cf-ipcountry`, and routes/bindings in `wrangler.toml`. See [deployment setup](setup/deployment.md). |
| Node.js 24 via Docker or VPS | Supported self-host path | The root `Dockerfile` builds a Next.js standalone image. `compose.production.yml` bundles PostgreSQL, one-off migrations, and the app with its built-in PostgreSQL jobs worker; add the optional worker profile for more job throughput, the optional Caddy profile for HTTPS, and the optional browser profile for PDF/PNG exports. Redis stays external. |

Vercel is not a first-class target. There is no `vercel.json` or
Vercel-specific geo order, and no analytics scripts render. A Vercel
deployment would need an external scheduler and a proxy-supplied geo header
(`GEO_COUNTRY_HEADER`, set at build time), and cannot use local-disk storage
or local Chromium exports.

Infrastructure is selected separately from the deployment mode. Storage,
Realtime, billing, and email each have an explicit driver variable, and the
defaults preserve the historical stack. Billing is a capability rather than a
hard-coded edition: `REQUO_BILLING_DRIVER=none` grants the full product tier,
while `polar` re-enables billing routes and plan entitlements even on a
self-hosted installation.

## What self-hosted mode changes

| Area | Requo Cloud | Requo Self-Hosted (default) |
| --- | --- | --- |
| Requo subscription | Free/Pro/Business plans | Not required and not assigned |
| Pricing page (`/pricing`, `/pricing.md`) | Available | Available when a billing driver is enabled; 404 when `none` |
| Billing settings (`/settings/billing`) | Available | Available when a billing driver is enabled; 404 when `none` |
| Checkout, portal, billing webhooks | Available | Available when a billing driver is enabled; 404 when `none` |
| Subscription expiry job | Runs | No-op when billing is disabled |
| Upgrade prompts, trial banners, plan badges | Available | Hidden when billing is disabled |
| Cloud plan restrictions | Apply | Not applied when billing is disabled |
| Requo license or phone-home | None | None |
| Core inquiries, quotes, invoices, customers | Available | Available |
| Manual customer payments | Available | Available |
| AI and email providers | Operator-configured | Operator-configured |
| New sign-ups | Open | Invite-only after the first account (`REQUO_SIGNUP_MODE`) |

Self-hosted without a billing driver is not "Cloud on the Free plan". It is a
separate deployment type. With `REQUO_BILLING_DRIVER=none`, entitlement reads
resolve to the full product tier, and the application does not require any
Requo Cloud certificate, feature flag, subscription row, or network call.
Setting a billing driver opts back into the plan model.

Customer payment records are unrelated to Requo subscriptions. Cash, bank
transfer, GCash, Maya, check, and other manually recorded customer payments
remain available in both modes.

### First run and sign-up policy

The first account created on a fresh self-hosted database becomes the
installation admin. Simultaneous first sign-ups are serialized with a
PostgreSQL advisory lock, so only one account can be created.

After that, `REQUO_SIGNUP_MODE` controls new accounts:

| Value | Behavior |
| --- | --- |
| `invite-only` (self-hosted default) | Password, magic-link, and Google sign-up require a pending email invite or a valid business invite link |
| `open` | Anyone can create an account |
| `closed` | New sign-ups are rejected |

Cloud defaults to `open`. The first self-hosted account is always admitted and
becomes admin, even before an admin exists. Opening `/invite/<token>` sets a
short-lived cookie so password, magic-link, and Google sign-up from that invite
are admitted; pending email invites admit sign-up when the email address
matches. A server-side check enforces the policy for every sign-up method.

**Email-less installs.** Invites and sign-up still work without an email
provider. Owners copy an invite link from Settings → Members, the invite dialog
explains that invite email is unavailable, and the invite page lets new
teammates create an account before accepting. Keep email verification off
(`AUTH_REQUIRE_EMAIL_VERIFICATION=false`, the Compose default) until a provider
is configured; magic-link sign-in, password reset, and invite emails require a
provider.

## Infrastructure you provide

The Compose stack provides PostgreSQL, the app, migrations, local-disk storage,
and the built-in jobs worker on one server. You own and pay for every external
service below. Requo does not fall back to Requo Cloud credentials or
infrastructure.

| Service | Requirement | Notes |
| --- | --- | --- |
| PostgreSQL | Required | Bundled in Compose (`db`). External PostgreSQL/Supabase also works; use `DATABASE_URL` for runtime and `DATABASE_MIGRATION_URL` for migrations when they differ. |
| Better Auth | Built in | Runs inside the app; it needs a strong secret and the public application URL. No external identity service is required. |
| Object storage | Required for file uploads | Bundled local volume in Compose, Supabase Storage, any S3-compatible bucket, or local disk. Uploads are served through authenticated application routes. |
| Realtime | Optional | Supabase Realtime when configured; in-app notifications still work with `REQUO_REALTIME_DRIVER=none`. |
| Email provider | Optional; required for auth email | Resend, Mailtrap, Brevo, or any SMTP server. Verification, password-reset, magic-link, and invite email cannot be delivered without a provider; copyable invite links still work. |
| Billing provider | Optional | Polar only when `REQUO_BILLING_DRIVER` selects it. Leave it as `none` for a billing-free install. |
| Background jobs | Built in | The PostgreSQL worker in the app runs follow-ups, digests, and event-driven jobs. Use `REQUO_JOBS_DRIVER=inngest` only if you prefer external Inngest. |
| Browser service | Optional | Playwright server for server-rendered PDF/PNG downloads. Without it, exports return a clear unavailable message and offer the printable view. |
| Redis (Upstash-compatible) | Optional | Caches, rate-limit mirrors, and cooldown state degrade to in-process or database fallbacks. |
| AI provider | Optional | AI features show a configuration message when no provider is set; the rest of the product keeps working. |
| Web push (VAPID) | Optional | Browser push is disabled when the key pair is not configured. |
| Cron scheduler | Not required | Scheduled jobs run through the built-in PostgreSQL worker in the app; legacy `/api/cron/*` routes remain for one release. See [Scheduled work](#scheduled-work). |

Google OAuth, Sentry browser reporting, and Cloudflare Turnstile auth bot
protection are optional integrations. They are active only when their own
environment variables configure them. `REQUO_ANALYTICS` currently accepts only
`none`; no analytics scripts are rendered. Optional integrations do not send
data to Requo Cloud.

## Required environment variables

`.env.self-hosted.example` is the starting point for Compose. Use
`.env.example` / `.env.local` for local development. Never commit filled env
files.

```env
REQUO_DEPLOYMENT_MODE=self-hosted

DATABASE_URL=postgresql://...
DATABASE_MIGRATION_URL=postgresql://...   # direct connection for migrations

BETTER_AUTH_SECRET=<at least 32 random characters>
BETTER_AUTH_URL=https://requo.example.com
NEXT_PUBLIC_BETTER_AUTH_URL=              # optional when same-origin
APP_TOKEN_HASH_SECRET=                    # optional; falls back to BETTER_AUTH_SECRET

# Object storage: supabase | s3 | local (auto-detects Supabase when unset)
REQUO_STORAGE_DRIVER=local
LOCAL_STORAGE_ROOT=.data/storage          # Compose sets /data/storage

# Supabase Storage (REQUO_STORAGE_DRIVER=supabase)
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=     # or NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=

# S3-compatible storage (REQUO_STORAGE_DRIVER=s3)
S3_BUCKET=
S3_REGION=auto                            # AWS S3: use the bucket's AWS region before storage:setup
S3_ENDPOINT=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_FORCE_PATH_STYLE=                      # 1 for MinIO and path-style endpoints
S3_PREFIX=

# Optional Playwright browser server for PDF/PNG exports (ws:// or wss://)
REQUO_BROWSER_WS_ENDPOINT=                # e.g. ws://browser:3000/ with Compose --profile browser

# Realtime: supabase | none. Unset uses Supabase when the JWT secret exists.
REQUO_REALTIME_DRIVER=
SUPABASE_JWT_SECRET=                      # only for Supabase Realtime

# Email: auto | resend | mailtrap | brevo | smtp
REQUO_EMAIL_DRIVER=auto
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=                              # 1 for implicit TLS (usually port 465)
SMTP_USER=
SMTP_PASSWORD=
SMTP_ALLOW_INSECURE_AUTH=                 # true only for trusted local relays
AUTH_REQUIRE_EMAIL_VERIFICATION=true      # false only when running without email

# Optional Cloudflare Turnstile bot protection for password auth; set both.
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=

# Background jobs: built-in PostgreSQL worker (default self-hosted)
REQUO_JOBS_DRIVER=postgres
REQUO_JOBS_WORKER_IN_APP=1

CRON_SECRET=<at least 16 random characters>   # legacy /api/cron/* routes only
```

`BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` must be the public origin users
visit. OAuth callbacks and emailed links are built from them.

### Cloud billing variables are not required

Do **not** set Requo Cloud's Polar credentials on a self-hosted
installation. These names are read only by Cloud billing code, and the related
routes are disabled in self-hosted mode:

```env
REQUO_BILLING_DRIVER=none

POLAR_ACCESS_TOKEN=
POLAR_WEBHOOK_SECRET=
POLAR_PRO_PRODUCT_ID=
POLAR_BUSINESS_PRODUCT_ID=
POLAR_PRO_YEARLY_PRODUCT_ID=
POLAR_BUSINESS_YEARLY_PRODUCT_ID=
```

Reusing Requo's production credentials in your own deployment is unsupported.
Unless you explicitly set `REQUO_BILLING_DRIVER` to `polar`, self-hosted mode
refuses checkout, portal, and webhook requests instead of charging anyone.

## Database

PostgreSQL is the source of truth for businesses, memberships, inquiries,
quotes, invoices, customer payments, subscriptions (Cloud only), and audit
records. Tenant isolation is enforced by `businessId`-scoped queries and
membership checks, not by the deployment mode.

Apply the committed migrations before starting a new application version.
`npm run db:migrate` also runs an idempotent plain-PostgreSQL bootstrap first:
it creates the `anon`/`authenticated` roles and the `storage.buckets` stand-in
when a plain database lacks them, and leaves Supabase-provisioned databases
untouched. To run only the bootstrap, use `npm run db:bootstrap:vanilla`.
Compose runs `npm run db:migrate:strict` in the one-off `migrate` service;
manual Docker/VPS deployments can run
`docker run --rm --env-file .env.production <image> npm run db:migrate:strict`.

`db:migrate:strict` requires `DATABASE_MIGRATION_URL` and rejects a pooler
port (for example Supabase port 6543). The runtime image includes `drizzle/`
and `scripts/migrate-db.mjs` so a one-off container built from the same image
can run it. The script holds a PostgreSQL advisory lock so concurrent runners
serialize. Remote URLs require TLS unless `sslmode` is set; single-label
Compose hostnames such as `db` connect without TLS. Never edit SQL migrations
that are already committed. Self-hosted installations do not need
`business_subscriptions` or `business_trial_claims` records, but the tables
stay in the schema so the same codebase and migrations serve both modes.

## Storage and realtime

File uploads go through one provider-neutral storage port. Choose a driver with
`REQUO_STORAGE_DRIVER`:

- `supabase` uses Supabase Storage. Set `NEXT_PUBLIC_SUPABASE_URL`, a
  browser-safe key (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`), and `SUPABASE_SERVICE_ROLE_KEY`.
- `s3` uses one S3-compatible bucket (AWS S3, Cloudflare R2, MinIO,
  Backblaze B2). Set the `S3_*` variables; `S3_PREFIX` keeps the logical
  buckets apart. Use `S3_REGION=auto` for R2, set the bucket's real region for
  AWS S3, and set `S3_FORCE_PATH_STYLE=1` for MinIO.
- `local` writes under `LOCAL_STORAGE_ROOT`. This is the Compose default and
  the zero-dependency choice for a single host. Use a persistent volume, and do
  not use local disk across multiple app instances unless the directory is
  shared.

When the variable is unset, Supabase is selected if its credentials exist;
otherwise uploads use local disk. Run `npm run storage:setup` after configuring
the driver: it creates the four private Supabase buckets with per-bucket size
limits, checks an S3 bucket, or creates the local root. S3 buckets must already
exist. The application still owns authorization, file limits, and content-type
checks. Keep buckets private: downloads and approval artifacts are proxied
through authenticated or token-scoped application routes, never a public bucket
URL.

Inquiry attachments upload directly to S3 with a presigned `PUT` URL. The
signature fixes the object key, content type, and exact `Content-Length`, so
the provider rejects a different byte count. Before accepting the inquiry, the
application checks the stored object's size and detected file type. The bucket
must allow browser `PUT` requests from the application origin; a typical CORS
rule is:

```json
[
  {
    "AllowedOrigins": ["https://requo.example.com"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 3000
  }
]
```

Downloads remain same-origin through Requo, so the bucket itself stays private.

Realtime is separate. `REQUO_REALTIME_DRIVER=supabase` requires
`NEXT_PUBLIC_SUPABASE_URL`, a browser-safe key
(`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY`), and
`SUPABASE_JWT_SECRET`. With `none`, or when the JWT secret is unset, Realtime is
disabled and the rest of the application — including notifications stored in
the database — continues to work.

The service-role key, S3 secret, and SMTP password must never be exposed to the
browser or committed to the repository.

## AI providers

Set your own key for at least one registered provider, or point Requo at any
OpenAI-compatible endpoint. No Requo key is used.

```env
GROQ_API_KEY=
GEMINI_API_KEY=
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_API_TOKEN=
NVIDIA_NIM_API_KEY=
OPENROUTER_API_KEY=
```

Embeddings and multimodal importer extraction require Gemini. Without a
Gemini key, semantic retrieval falls back to lexical search and AI-assisted
file extraction is unavailable.

### Use your own OpenAI-compatible provider

Self-hosted mode can use an OpenAI-compatible API, including OpenAI, Ollama,
vLLM, LiteLLM, Together, Fireworks, and similar services.

```env
AI_CUSTOM_BASE_URL=http://127.0.0.1:11434/v1
AI_CUSTOM_API_KEY=
AI_CUSTOM_MODEL=qwen3:8b
```

`AI_CUSTOM_BASE_URL` and `AI_CUSTOM_MODEL` must be set together.
`AI_CUSTOM_API_KEY` is optional for local endpoints that do not authenticate.

When `AI_CUSTOM_API_KEY` is set, requests include the key as a Bearer token,
so use an `https://` base URL for remote endpoints. Plain `http://` is suitable
for loopback or another trusted local path.

Cloud does not register the custom provider, but still validates the custom
provider environment variables. In particular, `AI_CUSTOM_BASE_URL` and
`AI_CUSTOM_MODEL` must be set together in Cloud mode too.

The custom model is prepended to every chat and completion routing profile.
It is not always tried first: capacity and health ranking can select a built-in
model even when the custom model is healthy. For later steps in a turn, the
router prefers the model that last succeeded. The same cooldown, fallback
chain, and invocation logging apply as for built-in providers. If the endpoint
is at capacity, over its context window, or failing, routing can advance to
the configured free-tier providers. Configure its behaviour with:

```env
AI_CUSTOM_TOOLS=true
AI_CUSTOM_QUALITY=9
AI_CUSTOM_CONTEXT_WINDOW=131072
AI_CUSTOM_MAX_OUTPUT_TOKENS=8192
AI_RPM_CUSTOM=60
AI_CUSTOM_COST_INPUT=0
AI_CUSTOM_COST_OUTPUT=0
```

- `AI_CUSTOM_TOOLS=false` skips the custom model for the tool-using Assistant
  and Agent profiles while still using it for quote and short-text work.
- `AI_CUSTOM_QUALITY` is 1-10; a model below a profile's minimum quality is
  skipped for that profile.
- `AI_RPM_CUSTOM=0` removes the local request cap. The provider may still
  enforce its own limit.

The built-in registry and routing profiles live in `lib/ai/`. Provider
allowances, routing ceilings, and the provider order are documented in
[AI provider limits](setup/ai-provider-limits.md). When no provider is
configured, AI surfaces show a clear configuration message; inquiries, quotes,
invoices, and manual payment records continue to work.

## Email providers

Set your own sender and provider credentials:

```env
RESEND_API_KEY=
RESEND_FROM_EMAIL=
RESEND_REPLY_TO_EMAIL=
# or
MAILTRAP_API_TOKEN=
# or
BREVO_API_KEY=
# or any SMTP server
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=
SMTP_USER=
SMTP_PASSWORD=
SMTP_ALLOW_INSECURE_AUTH=                 # true only for trusted local relays

EMAIL_DOMAIN=mail.example.com
EMAIL_FROM_DEFAULT=
EMAIL_FROM_NOTIFICATIONS=
EMAIL_FROM_SYSTEM=
EMAIL_FROM_QUOTES=
EMAIL_FROM_SUPPORT=
LOW_EMAIL_MODE=
```

`REQUO_EMAIL_DRIVER` accepts `auto`, `resend`, `mailtrap`, `brevo`, or `smtp`.
`auto` keeps the historical fallback chain and tries SMTP last; a named driver
is tried first, with the other configured providers as fallback.

Authentication email (verification and password reset) needs a working provider
and sender. Email verification stays required by default; set
`AUTH_REQUIRE_EMAIL_VERIFICATION=false` only when the installation intentionally
runs without email. Optional operational emails are controlled by
`LOW_EMAIL_MODE` and per-business settings. Missing optional email credentials
do not crash unrelated features; the affected send path reports that email is
not configured. See [Billing and Polar](setup/billing.md) only for Cloud
billing; it is not required here.

SMTP requires STARTTLS unless implicit TLS is enabled, regardless of
authentication. `SMTP_ALLOW_INSECURE_AUTH=true` permits cleartext only for
trusted loopback relays (`localhost`, `127.0.0.1`, or `::1`). The connected peer
must be a loopback address; otherwise the connection is rejected before
authentication or delivery, even if `localhost` resolves to a remote address.
Remote relays always require TLS. Certificate validation remains enabled.

For country detection the default header is `cf-ipcountry` (set by Cloudflare).
Set `GEO_COUNTRY_HEADER` to use a header supplied by your trusted proxy instead;
it is the sole override, and when set only that header is read. The trusted
proxy must overwrite the configured header and strip untrusted default country
headers from incoming requests. `GEO_COUNTRY_HEADER` is also read at build time
to bake the `/pricing` cache `Vary` header, so set it before `next build` as
well as at runtime. Without a matching header, `/pricing` displays USD.

For client IP detection (rate limits, auth, admin audit, billing), Requo Cloud
reads only `cf-connecting-ip`. Self-hosted installs read only the header named
by `REQUO_CLIENT_IP_HEADER` (default `x-real-ip`); other headers such as
`x-forwarded-for` are ignored, and lists or placeholder values are rejected.
The reverse proxy must overwrite the configured header and strip untrusted
copies:

```caddyfile
# Caddy (example.com block)
reverse_proxy 127.0.0.1:3000 {
  header_up X-Real-IP {remote_host}
  header_up Cf-Connecting-Ip ""
}
```

```nginx
# nginx location / block
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header Cf-Connecting-Ip "";
```

If `REQUO_CLIENT_IP_HEADER` names another single-value header, configure the
proxy to overwrite that header instead.

## Scheduled work

Self-hosted installs run background jobs in the app through the built-in
PostgreSQL worker. Jobs are stored in the `jobs` and `job_schedules` tables,
claimed with row locking, retried with backoff, and recovered after a worker
crash. A PostgreSQL advisory lock ensures only one app or worker instance
enqueues each scheduled run, so running more than one container is safe.

- `REQUO_JOBS_DRIVER` defaults to `postgres` when
  `REQUO_DEPLOYMENT_MODE=self-hosted`, and to `inngest` on Cloud.
- `REQUO_JOBS_WORKER_IN_APP=1` (default) runs the worker inside the app
  container. Add dedicated worker containers with the Compose `worker` profile
  (`--profile worker`) for extra throughput, or set it to `0` on the app when
  running worker-only containers.
- Administrators can inspect waiting, failed, and recent jobs and retry failed
  jobs at `/admin/jobs`.

All schedules and event handlers come from one job registry shared with the
Cloud Inngest driver. See [scheduler ownership](operations/SCHEDULER-OWNERSHIP.md).

The legacy `GET` routes under `/api/cron/` remain for one release for existing
external schedulers and require `Authorization: Bearer $CRON_SECRET`:

- `/api/cron/expire-quotes`
- `/api/cron/expire-approvals`
- `/api/cron/cleanup-inquiry-uploads`
- `/api/cron/token-log-cleanup`
- `/api/cron/expire-subscriptions` (returns a no-op summary when billing is disabled)

When upgrading an existing self-hosted install, turn off your external cron
schedule once the built-in worker is running so each task has one owner. An
unauthenticated or secret-less cron request fails closed.

## Runtime image and direct Docker use

The root `Dockerfile` builds a Node.js 24 production image from Next.js
standalone output. The build stage runs `npm ci` and `npm run build` with
placeholder `ARG`/`ENV` values. The runtime stage contains only the traced
standalone server, `.next/static`, `public`, `config`, `drizzle`, and
`scripts/migrate-db.mjs` plus the production dependencies needed by the app
and migration runner. It runs as the non-root `node` user, writes local
storage under `LOCAL_STORAGE_ROOT=/data/storage`, listens on `0.0.0.0:3000`,
and starts `node server.js`.

- `Docker HEALTHCHECK` probes `GET /api/health` inside the container.
- The server handles `SIGTERM` and `SIGINT`, closes its HTTP listener, and
  exits cleanly for container stops and rolling deploys. Compose also runs the
  app with `init: true` to reap child processes and forward signals.
- PostgreSQL and Redis are external services, not bundled in the image. The
  app image runs the built-in PostgreSQL jobs worker in-process by default; the
  optional Compose `worker` profile starts additional worker replicas.
- The runtime image includes `drizzle/` and `scripts/migrate-db.mjs`, so the
  same image can run migrations as a one-off container:
  `docker run --rm --env-file .env.production <image> npm run db:migrate:strict`.
- The explicit `browser` profile service (`mcr.microsoft.com/playwright:v1.59.1-noble`)
  serves Playwright sessions for PDF/PNG exports at `ws://browser:3000/`.
  `REQUO_BROWSER_WS_ENDPOINT` must point at that server. Without it, the slim
  image reports `EXPORT_UNAVAILABLE` with the print-view fallback instead of
  failing with a missing-binary error. A locally installed Chromium via
  `npx playwright install chromium` is used when the endpoint is unset in
  development.

Runtime identity, branding, legal pages, metadata, discovery files,
`NEXT_PUBLIC_*` values, storage/Supabase origins, and CSP origins are read when
the container runs (CSP per request in `proxy.ts`), so pass them with `-e` or
`--env-file` instead of `--build-arg`. Remaining build-time values are
`GEO_COUNTRY_HEADER` (for the `/pricing` cache `Vary` header),
`GOOGLE_SITE_VERIFICATION`, and bundled brand-font assets. Do not pass secrets
as build args; supply `BETTER_AUTH_SECRET` and `DATABASE_URL` only at runtime,
and restart the container after changing runtime values.

```bash
docker build -t requo:local .
docker run --env-file .env.production -p 3000:3000 \
  -e REQUO_PRODUCT_NAME="Acme Quotes" \
  -e BETTER_AUTH_URL=https://quotes.example.com \
  -e LOCAL_STORAGE_ROOT=/data/storage \
  -v requo-storage:/data/storage requo:local
# Optional mounted config:
#   -v /etc/requo/requo.config.json:/etc/requo/requo.config.json:ro \
#   -e REQUO_CONFIG_FILE=/etc/requo/requo.config.json
```

If you derive `.env.production` from `.env.example`, remove or comment
`LOCAL_STORAGE_ROOT=.data/storage` (or set `/data/storage`) so the env file
does not override the image default and bypass the mounted volume. Any Node.js
24+ host can also run the standalone build directly after `npm run build`:
`node .next/standalone/server.js` after copying `.next/static` and `public`
next to it, or use `npm run start` from a full checkout.

### Runtime identity and build-time limits

- Identity, legal pages, metadata, `robots.txt`, `sitemap.xml`, `llms.txt`,
  browser public settings (`NEXT_PUBLIC_*`), brand marks, and provider labels
  are resolved from the runtime environment or mounted config file. Changing
  them requires a process restart, not a rebuild. `npm run config:check` prints
  a public brand fingerprint for comparing resolved configurations.
- Legal pages, generic error states, and the admin forbidden page use the
  resolved config identity from `lib/config`, including mounted config-file
  overrides. See [legal pages](self-hosting/legal.md).
- Brand-font selection (`REQUO_BRAND_FONT` / `REQUO_BRAND_FONT_URL`) is not yet
  wired into the root layout: the build currently loads the bundled ApfelGrotezk
  font files. See [branding](self-hosting/branding.md#fonts).
- Cache and security headers: the `/pricing` `Vary` geo header is generated at
  build time from `GEO_COUNTRY_HEADER`, so set it before building as well as at
  runtime. CSP origins (Supabase, S3 upload host, Sentry, Turnstile, and
  `REQUO_CSP_*`) are generated per request in `proxy.ts` from runtime
  environment values; changing them requires a restart, not a rebuild.
- HSTS is sent at runtime by `proxy.ts`. Cloud sends
  `max-age=63072000; includeSubDomains; preload`. Self-hosted sends
  `max-age=63072000` only unless `REQUO_HSTS_INCLUDE_SUBDOMAINS=true` opts in
  to `includeSubDomains; preload`; development builds omit the header.

Admin health checks are available in the admin console. The storage row probes
the selected driver, and the billing row reports `Not used` when
`REQUO_BILLING_DRIVER` is `none` instead of warning about missing Polar
configuration.

## Environment and application security

- Only `NEXT_PUBLIC_*` values are exposed to the browser. Database URLs,
  Better Auth secrets, service-role keys, webhook secrets, and provider keys
  stay server-side.
- Use HTTPS in production. Set `BETTER_AUTH_URL` to the exact public origin and
  keep OAuth redirect URLs aligned.
- Keep `ADMIN_EMAILS` limited to operators you trust. Admin access still
  requires `user.role = "admin"` in the database; the allowlist does not grant
  access by itself.
- Better Auth, roles, permission checks, server-side authorization, and
  `businessId` tenant isolation remain enforced in self-hosted mode. Only
  Requo Cloud subscription restrictions are removed.
- Rotate secrets after a suspected leak. Do not reuse Requo Cloud production
  credentials or copy them into an independent deployment.
- Self-hosted checks are enforced on the server (route handlers, server
  actions, jobs). Hiding a button is not the access control.

## Backups and operational responsibility

You are responsible for:

- Database backups, point-in-time recovery, and tested restores.
- Storage volume or bucket backups and retention.
- TLS, DNS, host patching, and network access.
- Job monitoring, retries, and the legacy cron scheduler while you still use it.
- Email and AI provider accounts, quotas, costs, and deliverability.
- Applying migrations and application updates.
- Log retention, incident response, and support for your users.

Requo Cloud's SLA, support, and managed backups do not apply to an independent
installation. Budget for provider costs directly. See
[Backups, restore, and upgrades](#backups-restore-and-upgrades) for the Compose
commands.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| `npm run config:check` or a request fails with `REQUO_DEPLOYMENT_MODE must be "cloud" or "self-hosted"` | Use exactly `cloud` or `self-hosted`; empty values default to `cloud`. |
| `/pricing` or `/settings/billing` returns 404 | Expected when billing is disabled (`REQUO_BILLING_DRIVER=none`). |
| Checkout or billing webhook returns 404 | Expected when billing is disabled. |
| PDF/PNG export says it is unavailable | Set `REQUO_BROWSER_WS_ENDPOINT=ws://browser:3000/` in `.env.self-hosted`, start with `--profile browser`, or use the print view's browser print dialog. CSV exports still work. |
| AI features show a configuration message | Set at least one provider key and restart/redeploy. |
| Verification or password-reset email does not arrive | Configure a supported email provider and sender, then check provider logs. |
| Sign-up says it is invite-only or closed | Check `REQUO_SIGNUP_MODE`; on a fresh database the first account is always admitted as admin. Invitees must open their invite link or sign up with the invited email address. |
| Invite dialog says email is not configured | Configure an email provider or share the copyable invite link. Email invites stay unavailable until a provider is configured. |
| HSTS lacks `includeSubDomains` on self-hosted | Expected unless `REQUO_HSTS_INCLUDE_SUBDOMAINS=true` is set; only opt in when every subdomain serves HTTPS. |
| Follow-ups or digests do not run | Check that `REQUO_JOBS_DRIVER=postgres`, `REQUO_JOBS_WORKER_IN_APP=1`, and migrations ran (the `jobs` tables exist), then inspect failed jobs at `/admin/jobs` and app logs for `[jobs]` errors. |
| Uploads fail | Check `REQUO_STORAGE_DRIVER`, that driver's credentials, the bucket policy or `LOCAL_STORAGE_ROOT`, and storage quotas. |
| Container is unhealthy or restarts | Check `docker compose ... logs app` and `docker compose ... ps`; ensure `DATABASE_URL` and `BETTER_AUTH_SECRET` are set and migrations succeeded. |

For local development setup, see the [documentation index](README.md) and
[local setup](setup/local.md). For configuration keys, see
[configuration](self-hosting/configuration.md).
