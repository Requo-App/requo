# Requo Deployment Setup

## Summary

Requo deploys as a Next.js app with a Postgres database, Supabase storage credentials,
Better Auth secrets, transactional email providers, AI provider keys, and optional billing providers.

The deployed product is aimed at service businesses that need to capture
inquiries, turn them into quotes, share or send quotes, follow up, and track quote
views plus customer responses from one place.

Only the `main` branch deploys. Preview deployments are disabled in
`vercel.json` (`git.deploymentEnabled`: `main: true`, `"**": false`), so
pushes to any other branch or PRs build nothing on Vercel.

## Environment Variables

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
- `VERCEL_URL`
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

## Inngest Checklist

- Background jobs (cron schedules, workflow defaults, push notification side effects) run through Inngest at `/api/inngest`.
- Local development: set `INNGEST_DEV=1` and run `npm run dev` (app + Inngest); use `npm run dev:tunnel` when a public webhook URL is needed.
- Production:
  - Create an Inngest Cloud app for Requo.
  - Set `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` in Vercel.
  - Sync the app URL to `https://<your-domain>/api/inngest`.
  - Confirm all cron functions appear in the Inngest dashboard with the expected schedules.
- Do not expose `INNGEST_SIGNING_KEY` or `INNGEST_EVENT_KEY` to the browser.

## Better Auth Checklist

- Set `BETTER_AUTH_SECRET` to a stable production secret.
- Set `BETTER_AUTH_URL` to the canonical public app origin.
- Set `NEXT_PUBLIC_BETTER_AUTH_URL` only if you need an explicit browser-facing auth route override.
- Keep preview and production origins aligned with Better Auth trusted origins.
- If you deploy on Vercel, `VERCEL_URL` can be used to allow preview-origin requests.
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
<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:03f7ec644a8c5c9cbd2a2328abc7e77484b8aef732a6e4594a0043efb7c182e2 -->

- Self-hosted deployments can use `AI_CUSTOM_BASE_URL` + `AI_CUSTOM_MODEL` (and optional `AI_CUSTOM_API_KEY`) to add an OpenAI-compatible provider. The custom model is prepended to chat/completion profiles, but capacity and health ranking can select a built-in model first even when it is healthy. Later steps in a turn prefer the model that last succeeded. Cloud does not register the custom provider, but validates these environment variables.

<!-- /coderabbit-ai-generated:v1 -->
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
- Configure PayMongo for the one-time QR Ph option offered to Philippine businesses:
  - `PAYMONGO_SECRET_KEY` (`sk_test_...` or `sk_live_...`; the prefix selects the webhook signature mode)
  - `PAYMONGO_WEBHOOK_SECRET`

  Register `{NEXT_PUBLIC_APP_URL}/api/billing/paymongo/webhook` for `checkout_session.payment.paid` and enable QR Ph on the PayMongo account. QR Ph is a one-time prepaid term with no auto-renewal, and plan changes wait until the term ends. Setup details are in `docs/setup/billing.md`.
- `/pricing` uses Vercel's `x-vercel-ip-country` header to show local prices. Deploying on Vercel needs no extra configuration; on another host, set the same header in a proxy or the page falls back to USD. Polar still selects the checkout currency from the forwarded customer IP.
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

- **Vercel (production path):** compression terminates at the Vercel
  edge. Do not run `scripts/brotli-proxy.mjs` there — it is a
  self-host proxy and does not apply to Vercel serving. `/pricing`
  carries `Cache-Control: public, s-maxage=60` (see `next.config.ts`)
  so the edge may cache it; `/login` stays `private, no-store` by
  explicit policy (session-dependent shell) and is never shared-cached.
  Owner verification after deploy (not run from the dev environment):
  `curl -sI -H 'Accept-Encoding: br' https://<your-domain>/pricing`
  and confirm a brotli (or at minimum gzip) `Content-Encoding`, and
  repeat against `/` and `/login` expecting no shared-cache hit on
  `/login`.
- **Self-host (non-Vercel):** run the included caching proxy in front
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
  untouched. It forwards `x-vercel-ip-country`/`cf-ipcountry` to the
  origin and keys its cache by country, so each country's display
  currency on `/pricing` is cached separately.
- Prefer a CDN/front proxy with brotli + cache where available; the
  included proxy is the self-host fallback, sized for a single node.

## Rollout Order

1. Provision the database and set `DATABASE_URL` plus `DATABASE_MIGRATION_URL`.
2. Set Better Auth envs and deploy the app at the intended public origin.
3. Run `npm run db:migrate`.
4. Configure Supabase storage credentials and verify upload-backed flows.
5. Configure email providers and verify forgot-password plus quote-send flows.
6. Configure at least one AI provider and verify the inquiry assistant.
7. Configure Polar if checkout is part of the deployment.
8. Configure Inngest Cloud and verify cron schedules plus event-triggered functions sync successfully.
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
- Server logs are structured and correlated, but the deployment does not
  configure a log drain, alert routing, or observability dashboard; see
  [Observability and correlation IDs](../operations/OBSERVABILITY.md).
- SQL RLS helpers and policies exist, but the app does not currently inject `app.current_user_id` into the Postgres session, so database-session RLS is not the main enforcement path for runtime queries yet.
