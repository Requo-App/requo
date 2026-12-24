# Requo Deployment Setup

## Summary

Requo deploys as a Next.js app with a Postgres database, Supabase storage credentials,
Better Auth secrets, transactional email providers, AI provider keys, and optional billing providers.

The deployed product is aimed at service businesses that need to capture
inquiries, turn them into quotes, share or send quotes, follow up, and track quote
views plus customer responses from one place.

Production runs on Cloudflare Workers (OpenNext) since 2026-12-15; see
[Production topology](#production-topology-cloudflare-workers) below. Only
`main` deploys, and preview deployments are disabled in the Cloudflare
Builds settings (see [Cloudflare Git-connected
Builds](#cloudflare-git-connected-builds)), so pushes to any other branch
or PRs deploy nothing. Rollback uses Cloudflare Worker version rollback —
see [Rollback](#rollback).

## Production topology (Cloudflare Workers)

Production runs on Cloudflare Workers via OpenNext since 2026-12-15. See
[the OpenNext Worker design spec](../superpowers/specs/2026-12-15-proper-opennext-worker-design.md)
for rationale; this section is the operational summary.

- `requo.app` and `www.requo.app` are custom-domain routes (`routes` with
  `custom_domain = true` in `wrangler.toml`) pointing at the `requo` Worker.
  Deploying the config creates/manages the DNS records for those hostnames.
- The `workers.dev` route is also enabled (`workers_dev = true`) and serves
  the same Worker; it was used for smoke checks before cutover.
- Rollback is by Worker version (see [Rollback](#rollback)); Cloudflare
  retains previous production versions for instant rollback.
- Deploys run through Cloudflare's Git-connected Builds from `main`, not
  GitHub Actions (`.github/workflows/cloudflare-workers.yml` verifies on
  pull requests and `main` that the OpenNext bundle builds and fits the
  Workers size limit; a failed or oversized build fails the check).

### Cloudflare Git-connected Builds

Production settings (Cloudflare dashboard → Workers → `requo` → Settings →
Builds):

- Build command:
  `npx opennextjs-cloudflare build && find .open-next -name '*.map' -delete`
- Deploy command: `npm run deploy:cloudflare`
  (`npm run db:migrate:strict` → `opennextjs-cloudflare populateCache remote`
  → `wrangler deploy --minify --upload-source-maps=false` →
  `npm run verify:deploy`). `populateCache` runs before `wrangler deploy` so
  prerendered entries are copied into `.open-next/assets/cdn-cgi/_next_cache`
  and uploaded with the Worker's Static Assets. The migration runs first and
  strict mode fails the chain before the new Worker version deploys if it
  cannot connect or a migration fails.
- `.npmrc` sets `node-options` to an `--import` data URL that adds
  `--noMinify` to `opennextjs-cloudflare build` (a file preload breaks
  dependency postinstall scripts, whose cwd is inside `node_modules`).
  Minifying the OpenNext server bundle during the build step needs more
  than the 8 GB Workers Builds limit and gets OOM-killed;
  `wrangler deploy --minify` still minifies the Worker at deploy time
  (under the 64 MiB upload limit).
- Previews are **disabled**. Reason: with observability on, `wrangler
  preview` uploads sourcemaps and the upload exceeds the 60 MiB limit.
  (Production deploys pass `--upload-source-maps=false` for the same reason.)

## Environment Variables

### Build-time variables (Cloudflare Builds)

These are set in the Builds settings, not as Worker secrets:

- Real production `NEXT_PUBLIC_*` values (see the inventory below). Anything
  `NEXT_PUBLIC_*` is inlined into the browser bundle at build time, so a
  runtime secret set later cannot change what was shipped — the build must
  see the real prod values (e.g. `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`).
- Dummies so build-time env validation/prerendering passes without baking
  real secrets into the bundle: `DATABASE_URL`, `BETTER_AUTH_SECRET`, and
  `SUPABASE_SERVICE_ROLE_KEY`.
- Workers build toggles: `NEXT_PPREFETCH_OFF=1`, `NEXT_INLINE_CSS_OFF=1`,
  `NEXT_CF_BUILD=1`. With `NEXT_CF_BUILD=1`, public pages, metadata, discovery
  files, and runtime-config route handlers prerender from these build-time
  values instead of deferring to request time (OpenNext cannot resume Cache
  Components postponed state on workerd). Set any custom `REQUO_*` public
  identity values in Builds settings as well; self-hosted Node/Docker builds
  keep resolving identity and CSP at runtime.
- `DATABASE_MIGRATION_URL` — the **real** production direct Postgres URL
  (port 5432, not the 6543 pooler) so the deploy command can run
  `npm run db:migrate:strict` before the new version goes live. Keep it as a
  secret Builds setting; it is not a `NEXT_PUBLIC_*` value.
- `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING` as a dummy: local binding
  resolution during builds must not demand a real local Hyperdrive string;
  the runtime binding uses the remote Cloudflare-side config (see
  [Bindings](#bindings-wranglertoml)).
- `TURNSTILE_SECRET_KEY` as a build-time placeholder only (not the real
  secret): env validation (`superRefine` in `lib/env.ts`) requires
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` to be set
  together, and the real site key is present at build time, so a placeholder
  secret must be too. The real `TURNSTILE_SECRET_KEY` is a runtime secret.

### Runtime secrets (Worker)

Real server secrets are **not** set in Builds. They are uploaded as Worker
secrets with `wrangler secret bulk` from a local `prod.env` at deploy time:

```bash
npx wrangler secret bulk prod.env
```

- Never commit `prod.env` or any secret value; it stays on the operator's
  machine. `wrangler.toml` `[vars]` holds only non-secret production values
  (e.g. `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, `POLAR_SERVER=production`).
- To rotate a runtime secret, update `prod.env` and re-run
  `wrangler secret bulk`. Build-time `NEXT_PUBLIC_*` values are instead
  changed in the Builds settings and take effect on the next build.

### Core runtime

- `DATABASE_URL`
- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_URL`
- `APP_TOKEN_HASH_SECRET`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_JWT_SECRET`

### Database tooling

- `DATABASE_MIGRATION_URL`

### Optional but recommended

- `NEXT_PUBLIC_BETTER_AUTH_URL`
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` (set both to enable auth bot protection)
- `ADMIN_EMAILS`
- `RESEND_API_KEY`
- `MAILTRAP_API_TOKEN`
- `BREVO_API_KEY`
- `EMAIL_DOMAIN`
- `EMAIL_FROM_DEFAULT`
- `EMAIL_FROM_NOTIFICATIONS`
- `EMAIL_FROM_SYSTEM`
- `EMAIL_FROM_QUOTES`
- `EMAIL_FROM_SUPPORT`
- `RESEND_FROM_EMAIL` (legacy fallback)
- `RESEND_REPLY_TO_EMAIL`
- `GROQ_API_KEY`
- `GEMINI_API_KEY`
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`
- `NVIDIA_NIM_API_KEY` (production exception: hosted NIM is documented for development/testing)
- `OPENROUTER_API_KEY`
- Polar billing variables when checkout is enabled
- `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` for Inngest Cloud background jobs

## Bindings (wrangler.toml)

- `ASSETS` — Workers Static Assets serving `.open-next/assets`; doubles as
  the incremental cache (below).
- `HYPERDRIVE` — Hyperdrive config `requo-prod-db`
  (`526a68600b354e4ca3dd7bdae8f3d717`) wrapping the production Supabase
  pooler, with `remote = true` so deploys use the Cloudflare-side config
  instead of demanding a local connection string. Workers cannot open raw
  TCP sockets to Postgres, so the Worker reaches the database through this
  binding; Node hosts ignore it and use `DATABASE_URL` directly.
- `NEXT_CACHE_DO_QUEUE` — Durable Object queue for cache revalidation.
- `NEXT_TAG_CACHE_DO_SHARDED` — Durable Object sharded tag cache
  (`baseShardSize: 12` in `open-next.config.ts`).
- `WORKER_SELF_REFERENCE` — service binding to this Worker (`requo`),
  required by the cache overrides (`open-next.config.ts`).
- `BROWSER` — Browser Run (headless Chrome) for PDF/PNG export
  (`lib/pdf/html-to-image-cf.ts`, which Workers builds alias from
  `@/lib/pdf/html-to-image`). Browser Run prints PDFs directly with
  `page.pdf()` and screenshots PNGs, so Workers never run the PNG-to-PDF
  conversion. Cloud caps document exports at 25 per business per 24 hours;
  when reached the API returns 429 `EXPORT_DAILY_LIMIT` with the print-view
  URL and the UI offers browser printing. Free tier: 10 browser-min/day.
  Node hosts ignore the binding and use local Playwright
  (`lib/pdf/html-to-image.ts`), without the daily cap.

Incremental cache: Workers Static Assets remain the read-only store for
prerendered routes, while `"use cache"` entries use the per-data-center
Cloudflare Cache API (`lib/cache/opennext-incremental-cache.ts`). The custom
cache advertises the static-assets cache name so `populateCache remote` copies
the build's entries into `.open-next/assets/cdn-cgi/_next_cache` before
`wrangler deploy`. The Cache API is free, needs no card, and is invalidated
through the existing Durable Object tag cache; each data center keeps its own
copy. Cache interception is enabled (`open-next.config.ts`); the tag cache and
queue stay on Durable Objects. A KV
incremental cache was tried first, but every deploy's `populateCache` rewrites
all entries and exhausted the free-plan KV write quota (1000/day), failing
deploys. R2 is an option only if a card is added later. Prerendered entries
still refresh on deploy rather than runtime revalidation — acceptable here
because the app has no time-based ISR and content changes via deploys. See the
[design spec addendum](../superpowers/specs/2026-12-15-proper-opennext-worker-design.md).

Hyperdrive query caching is enabled by default and can return reads up to 60
seconds old, which is unsafe for sessions, permissions, and reads after writes.
Disable query caching on the production config
(`npx wrangler hyperdrive update 526a68600b354e4ca3dd7bdae8f3d717 --caching-disabled`),
or bind a second cache-disabled Hyperdrive configuration for those reads. The
free plan allows up to 10 configurations.

## Scheduled jobs (Inngest)

All scheduled jobs run through Inngest. The five daily maintenance jobs were
moved from wrangler cron triggers to Inngest with the same schedules:

- `0 1 * * *` — `cron-expire-quotes`
- `0 2 * * *` — `cron-expire-subscriptions`
- `0 3 * * *` — `cron-token-log-cleanup`
- `0 4 * * *` — `cron-expire-approvals`
- `0 5 * * *` — `cron-cleanup-inquiry-uploads`

The `/api/cron/*` routes remain for one release for older self-hosted
schedules; they authenticate with `CRON_SECRET` and should not be scheduled
because Inngest is now the single owner. See
[Scheduler Ownership](../operations/SCHEDULER-OWNERSHIP.md).

## Inngest Checklist

- Background jobs (cron schedules, workflow defaults, push notification side effects) run through Inngest at `/api/inngest`.
- Local development: set `INNGEST_DEV=1` and run `npm run dev` (app + Inngest); use `npm run dev:tunnel` when a public webhook URL is needed.
- Production:
  - Create an Inngest Cloud app for Requo.
  - Set `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` as Worker runtime secrets (see [Runtime secrets](#runtime-secrets-worker)).
  - Sync the app URL to `https://<your-domain>/api/inngest`.
  - Confirm all cron functions appear in the Inngest dashboard with the expected schedules.
- Do not expose `INNGEST_SIGNING_KEY` or `INNGEST_EVENT_KEY` to the browser.

## Better Auth Checklist

- Set `BETTER_AUTH_SECRET` to a stable production secret.
- Set `BETTER_AUTH_URL` to the canonical public app origin.
- Set `NEXT_PUBLIC_BETTER_AUTH_URL` only if you need an explicit browser-facing auth route override.
- Keep preview and production origins aligned with Better Auth trusted origins.
- Add provider credentials only for the OAuth providers you want to expose:
  - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
  - Configure transactional email for optional magic-link sign-in.
- Optionally add Cloudflare Turnstile to password sign-up, password sign-in,
  and password reset by setting both `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and
  `TURNSTILE_SECRET_KEY`. Leave both empty to disable it; setting only one
  fails environment validation.
- Provider callback URLs use `/api/auth/callback/<provider>`.

## Supabase Checklist

- Provide `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
- Provide `SUPABASE_JWT_SECRET` so Better Auth users can subscribe to Supabase Realtime for dashboard notifications.
- Use the Supabase pooler host for both database env vars:
  - `DATABASE_URL` on port `6543`
  - `DATABASE_MIGRATION_URL` on port `5432`
- Keep the host, username, password, and database the same between those two values. Only the port should change.
- On Cloudflare Workers the runtime database path is the `HYPERDRIVE` binding, not `DATABASE_URL` (see [Bindings](#bindings-wranglertoml)); `DATABASE_URL`/`DATABASE_MIGRATION_URL` remain the direct-connection values for migrations and Node/self-hosted runs.
- If the Connect dialog only shows the `6543` pooler string, duplicate it and change the port to `5432` for `DATABASE_MIGRATION_URL`.
- Run the existing Drizzle migrations before exercising storage-backed features.
- The app expects the migrations to manage the private bucket configuration for:
  - `inquiry-attachments`
  - `knowledge-files`
  - `business-assets`
  - `profile-assets`
- Keep private asset access server-side. The current design uses authenticated route handlers to download private files.

Example:

```env
DATABASE_URL=postgresql://postgres.<project-ref>:<db-password>@aws-<region>.pooler.supabase.com:6543/postgres
DATABASE_MIGRATION_URL=postgresql://postgres.<project-ref>:<db-password>@aws-<region>.pooler.supabase.com:5432/postgres
```

## Email Delivery Checklist

- Configure providers in fallback order: Resend, Mailtrap, then Brevo.
- Create API keys for each provider you want to enable: `RESEND_API_KEY`, `MAILTRAP_API_TOKEN`, and `BREVO_API_KEY`.
- For a small deployment, keep only one provider configured. Fallback across
  Resend/Mailtrap/Brevo remains available, but unnecessary provider
  configuration should be avoided.
- Set `EMAIL_DOMAIN` to the verified sending domain. For this Requo environment, use `test.requo.app`.
- Configure senders centrally with `EMAIL_FROM_DEFAULT`, `EMAIL_FROM_NOTIFICATIONS`, `EMAIL_FROM_SYSTEM`, `EMAIL_FROM_QUOTES`, and `EMAIL_FROM_SUPPORT`.
- Do not use personal mailbox domains such as `gmail.com`, `outlook.com`, `hotmail.com`, `yahoo.com`, or `icloud.com` for sender addresses.
- Set `RESEND_REPLY_TO_EMAIL` to the reply target mailbox if customer replies should go to a different inbox.
- Verify the sending domain in Resend, Mailtrap, and Brevo before relying on that provider in production.
- Publish the SPF, DKIM, and DMARC DNS records required by the providers you enable. Provider-specific domain verification is handled outside code.
- Expect password reset email flows to be best-effort when email providers are absent.
- Expect quote sending to fail clearly when no email provider is configured.

### Low-email deployments (limited/free quotas)

Set `LOW_EMAIL_MODE=1` to reduce outbound email to authentication plus the
core inquiry-to-quote workflow. This is the intended default for a
low-volume deployment. Do NOT use `DISABLE_TRANSACTIONAL_EMAILS=1` as the
general solution — it skips auth email callbacks and can break verification,
password reset, and magic-link flows.

Active when `LOW_EMAIL_MODE=1` (see `getActiveEmailPaths()` in `lib/env.ts`
for the code-level inventory):

- Kept: email verification, password reset, explicit owner-requested quote
  delivery (`sendQuoteEmail`), manual quote-link sharing (no email involved).
- Kept with independent toggle: magic-link login only when email is
  configured and `DISABLE_MAGIC_LINK` is not `1`.
- Disabled: inquiry acknowledgment email (per-business `sendInquiryAckEmail`
  still controls non-low-email deployments; new businesses default off in
  low-email mode).
- Disabled: follow-up reminder email (in-app `follow_up_due` notifications
  still sent via `notifyInAppOnFollowUpReminder`; control email separately
  with `notifyOnFollowUpReminder`).
- Disabled: quote auto-follow-up processing (feature code retained; the job
  early-returns in low-email mode).
- Disabled: automatic follow-up sends (manual follow-ups and in-app
  reminders unaffected; the job early-returns in low-email mode).
- Disabled: weekly analytics digest emails (dashboard analytics unaffected).
- Disabled: analytics scheduled report emails (set report records to
  `enabled = false` for defense in depth; the job also early-returns).
- Replaced: business member invite email (invite creation still returns a
  secure link — copy/share it manually from Members → pending invites).

Owner events (new inquiries, quote responses, quote views, revisions) use
the existing in-app notification center plus web push — no email required.
`notifyOnNewInquiry`, `notifyOnQuoteSent`, `notifyOnQuoteResponse`, and
`notifyOnMemberInviteResponse` are legacy settings with no active email call
sites; in-app/push equivalents remain authoritative.

## AI Provider Checklist

- Configure one or more free-tier-first AI providers: `GROQ_API_KEY`, `GEMINI_API_KEY`, `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN`, `NVIDIA_NIM_API_KEY` (production exception), or `OPENROUTER_API_KEY`.


- Self-hosted deployments can use `AI_CUSTOM_BASE_URL` + `AI_CUSTOM_MODEL` (and optional `AI_CUSTOM_API_KEY`) to add an OpenAI-compatible provider. The custom model is prepended to chat/completion profiles, but capacity and health ranking can select a built-in model first even when it is healthy. Later steps in a turn prefer the model that last succeeded. Cloud does not register the custom provider, but validates these environment variables.

- The router registers providers in this order: Groq, Gemini, Cloudflare Workers AI, NVIDIA NIM, then OpenRouter. Routing profiles in `lib/ai/routing-profiles.ts` choose the per-task model order. A model is eligible for routing for a task only if it appears in both the routing catalog returned by `getModelCatalog()` in `lib/ai/catalog.ts` (built-in entries plus the self-hosted custom entry) and that task's routing profile; see `docs/setup/ai-provider-limits.md` for allowances, the NVIDIA exception, and safeguards.
- Keep all AI API keys server-only.
- Plan separate monitoring for rate limits, quota exhaustion, and model-availability failures.

## Billing Checklist

- Billing is business-scoped. `business_subscriptions` is authoritative and `businesses.plan` is a read cache. Each business has its own subscription.
- Configure Polar (https://docs.polar.sh) for recurring subscription billing in fixed local currencies:
  - `POLAR_ACCESS_TOKEN`
  - `POLAR_WEBHOOK_SECRET`
  - `POLAR_SERVER` (`sandbox` for dev / preview; `production` for live charges — cut over only after sandbox validation)
  - `POLAR_PRO_PRODUCT_ID`
  - `POLAR_PRO_YEARLY_PRODUCT_ID`
  - `POLAR_BUSINESS_PRODUCT_ID`
  - `POLAR_BUSINESS_YEARLY_PRODUCT_ID`
- Add a fixed price in each supported currency (USD, PHP, GBP, CAD, AUD, EUR, NZD, SGD, AED, INR, ZAR) to all four Polar products, and set the organization's default presentment currency to USD. The price table, country mapping, and tax behavior are in `docs/setup/billing.md`.
- `/pricing` uses the `cf-ipcountry` request header (set by Cloudflare) to show local prices. On a self-hosted deployment without that header the page falls back to USD, unless a proxy sets `cf-ipcountry` (or `GEO_COUNTRY_HEADER` names another header). Polar still selects the checkout currency from the forwarded customer IP.
- Point webhooks at:
  - `/api/billing/polar/webhook`
- Subscribe the webhook to subscription.* and order.* events (see `docs/setup/billing.md` for the full list). Refunds happen in the Polar customer portal; refund.* events fall through as `ignored` post-refactor.
- Read `docs/setup/billing.md` before enabling live checkout. The "Production cutover" section there documents the full sandbox→production switch step by step, including pre-cutover checks, env replacement order, post-deploy verification, and the rollback path.

## Response Compression (Brotli)

Decision (2026-12-10): brotli terminates at the serving edge, never in
app code. `next start` only gzip-compresses, and brotli measured
54-68% smaller than gzip on the oversized SSR HTML of `/`, `/pricing`,
and `/login` (WSL production build, loopback; bodies integrity-verified
by decompression — see `docs/engineering/property-invariants.md`).
TTFB was unchanged within noise: the win is transfer bytes on real
networks, not server time.

- **Cloudflare Workers (production path):** compression terminates at the
  Cloudflare edge. Do not run `scripts/brotli-proxy.mjs` there — it is a
  self-host proxy and does not apply to Workers serving. `/pricing`
  carries `Cache-Control: public, s-maxage=60` (see `next.config.ts`)
  so the edge may cache it; `/login` stays `private, no-store` by
  explicit policy (session-dependent shell) and is never shared-cached.
  Owner verification after deploy (not run from the dev environment):
  `curl -sI -H 'Accept-Encoding: br' https://<your-domain>/pricing`
  and confirm a brotli (or at minimum gzip) `Content-Encoding`, and
  repeat against `/` and `/login` expecting no shared-cache hit on
  `/login`.
- **Self-host (non-Workers):** run the included caching proxy in front
  of the origin and expose only the proxy port:

  ```bash
  npm run build
  npm run start:app        # origin, default :3000
  PORT=3101 ORIGIN=http://127.0.0.1:3000 npm run start:proxy
  ```

  The proxy (`scripts/brotli-proxy.mjs`, unit-tested in
  `tests/unit/brotli-proxy.test.ts`) brotli-compresses publicly
  cacheable responses once per URL+country (60s TTL, 256 entries /
  64MB bound) and hard-bypasses Cookie/Authorization requests,
  non-GET, and `private`/`no-store`/`Set-Cookie` responses. Measured
  in WSL (loopback): `/` 230,222B gzip → 107,924B brotli; `/pricing`
  287,024B → 93,489B (cache hits ~2ms locally); `/login` bypassed
  untouched. It forwards `cf-ipcountry` to the
  origin and keys its cache by country, so each country's display
  currency on `/pricing` is cached separately.
- Prefer a CDN/front proxy with brotli + cache where available; the
  included proxy is the self-host fallback, sized for a single node.

## Verification after deploy

After a production deploy (and before trusting it):

- `https://requo.app` and `https://requo.app/login` return 200; `www.requo.app`
  also serves from the Worker.
- `https://requo.app/api/health` returns 200 with `{"status":"ok"}` and no
  configuration details.
- Smoke the main public routes from the design spec: `/`, `/login`,
  `/pricing`, a public inquiry page, and the login redirect.
- Cloudflare dashboard → Workers → `requo` → Logs (Worker Logs are enabled
  via `[observability]` in `wrangler.toml`):
  - No request-hang cancellations.
  - No dummy-cache errors (the DO/static-assets caches replaced the scaffold
    dummy caches).
  - Informational Durable Object `jsrpc` lines are normal, not errors.
- The Builds deploy command completed, including the `populateCache remote`
  and `verify:deploy` steps, with no sourcemap-size failure
  (`--upload-source-maps=false`).
- `npm run verify:deploy` (`scripts/verify-deploy.mjs`) called
  `GET /api/health` and the public `/` page: health returned 200 with exactly
  `{"status":"ok"}` and `Cache-Control: no-store`; `/` returned 200 HTML.
  Run it against another host with
  `REQUO_DEPLOY_VERIFY_URL=https://example.com npm run verify:deploy`.
  It retries up to 5 times (2 seconds apart) while a new deployment settles.

## Rollback

Production rollback is a Cloudflare Worker version rollback — the previous
production version stays deployable; no DNS changes are involved (the
custom-domain routes stay attached to the Worker).

1. Cloudflare dashboard → Workers → `requo` → Deployments: roll back to the
   previous production version (or run `npx wrangler rollback` with the
   requo-account credentials).
2. Verify `https://requo.app` and `https://requo.app/login` return 200 and
   Worker Logs show no new errors for the rolled-back version.
3. Fix forward on `main` (revert the offending change if needed) and let the
   next production deploy supersede the rollback; do not leave a rolled-back
   version serving indefinitely without a tracked follow-up.

## Self-hosted deployments

The Node/Docker self-hosted path is unchanged by the Workers move: the app
runs under Node with `DATABASE_URL` pointing directly at Postgres (see
[Supabase Checklist](#supabase-checklist)), PDF/PNG export uses local
Playwright, and response compression uses the self-host proxy (see
Response Compression above).

- Do **not** set `NEXT_CF_BUILD` in a self-hosted deployment — it is a
  Workers-build toggle. The `HYPERDRIVE` and `BROWSER` bindings are also
  Workers-only; Node hosts ignore them.
- The `docker` CI job builds the root `Dockerfile`, starts the image against a
  PostgreSQL service after running bootstrap and migrations, waits for
  `GET /api/health`, then runs `scripts/test/docker-smoke.mjs`: sign up,
  create a business through onboarding, submit a public inquiry, create a
  quote from the inquiry, and mark it sent manually. Run the same smoke check
  against a local container after `npx playwright install chromium`:
  `PLAYWRIGHT_BASE_URL=http://localhost:3000 node scripts/test/docker-smoke.mjs`.

## Rollout Order

1. Provision the database and set `DATABASE_URL` plus `DATABASE_MIGRATION_URL`.
2. Set Better Auth envs and deploy the app at the intended public origin.
3. Run `npm run db:migrate:strict` (the production deploy command runs it automatically for Cloudflare Workers).
4. Configure Supabase storage credentials and verify upload-backed flows.
5. Configure email providers and verify forgot-password plus quote-send flows.
6. Configure at least one AI provider and verify the inquiry assistant.
7. Configure Polar if checkout is part of the deployment.
8. Configure Inngest Cloud, confirm the scheduled and event-triggered functions sync successfully, and check the five daily maintenance jobs in the Inngest dashboard.
9. Bootstrap admin access (see Admin Access Checklist below).
10. Run the baseline health checks and smoke-test dashboard login, non-member denial, public inquiry submission, quote send/share, and public quote response.

## Admin Access Checklist

The admin console lives at the `/admin` path (no subdomain, no separate
login). To make it accessible in production:

1. **Bootstrap admin access.**
   Admin access is role-based: a user with `role = "admin"` signs in
   normally and visits `/admin`. Promote the first admins from the
   `ADMIN_EMAILS` allowlist:
   ```
   npx tsx scripts/bootstrap-admin.ts
   ```
   Re-runs are idempotent. `ADMIN_EMAILS` seeds that list and keeps the
   proxy from rejecting a freshly promoted admin while the session cache
   catches up; it does not grant console access by itself, so an account
   added to the allowlist still needs the promotion step.

2. **Verify.**
   Sign in with a promoted admin's Requo account, then visit `/admin`.
   Logged-out visitors go to `/login`; signed-in non-admins get a 403.

## Current Operational Gaps

- Live provider behavior is not covered by the default automated suite.
- Server logs are structured and correlated, and Worker Logs are enabled
  in `wrangler.toml` (`[observability]`), but the deployment does not
  configure an external log drain or alert routing; see
  [Observability and correlation IDs](../operations/OBSERVABILITY.md).
- SQL RLS helpers and policies exist, but the app does not currently inject `app.current_user_id` into the Postgres session, so database-session RLS is not the main enforcement path for runtime queries yet.
