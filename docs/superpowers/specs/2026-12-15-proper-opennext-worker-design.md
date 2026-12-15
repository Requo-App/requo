# Proper OpenNext Cloudflare Worker — Design

Date: 2026-12-15. Status: approved direction (single Worker, configured per OpenNext docs).

## Why the patch train happened

The scaffold shipped `defineCloudflareConfig()` with defaults: dummy
incremental/tag caches, no queue, dummy build-time public env vars, and a
plain `wrangler deploy`. Each missing production piece then surfaced one
deploy at a time (bundle size, TCP hang, dummy-cache errors, sourcemaps).
This design replaces that with the complete documented configuration in
one pass.

## Root causes (verified in production logs)

1. **Bundle size**: `inlineCss` put CSS text (~94%) into all 97 route
   client-reference manifests that OpenNext inlines into the handler.
   Fixed by `NEXT_INLINE_CSS_OFF=1` for Workers builds (#224, kept).
2. **Request hang**: postgres-js cannot open TCP sockets to arbitrary
   hosts from workerd; through Hyperdrive it works, but our options set
   `prepare: false`, which Cloudflare's Hyperdrive docs explicitly say
   hangs with Postgres.js. Additionally the app held one global pooled
   client, which OpenNext's DB guide forbids on Workers (pooled
   connections must not be reused across requests).
3. **Caches**: the app calls `revalidateTag`/`revalidatePath` in ~162
   places, but no incremental/tag cache or queue bindings existed
   ("Dummy cache does not cache anything" in Worker logs).
4. **Deploy**: plain `wrangler deploy` never populates the incremental
   cache; OpenNext's deploy/populate step is required. Observability
   sourcemap upload exceeds the 60 MiB limit for preview deploys
   (previews disabled in Builds settings until that is solved;
   production deploys pass `--upload-source-maps=false`).

## Target configuration (all free-tier compatible)

- **Incremental cache**: Workers KV (`NEXT_INC_CACHE_KV`, namespace
  `requo-inc-cache`). R2 would be the docs' first choice but account
  activation requires a billing card; KV needs none. Trade-off accepted:
  KV is eventually consistent; our revalidation is on-demand tags over
  mostly dynamic dashboard data, and marketing/SSG entries are
  build-populated.
- **Tag cache**: DO-sharded tag cache (`NEXT_TAG_CACHE_DO_SHARDED`,
  baseShardSize 12). Durable Objects need no separate resource/payment.
- **Queue**: DO queue (`NEXT_CACHE_DO_QUEUE`) for time-based revalidation.
- **Self-reference service binding** `WORKER_SELF_REFERENCE` → `requo`.
- **Database**: Hyperdrive config `requo-prod-db`
  (`526a68600b354e4ca3dd7bdae8f3d717`, `remote = true`) wrapping the prod
  Supabase pooler. `lib/db/client.ts` exports `getDb()` (React `cache()`,
  new postgres-js client per request): via Hyperdrive use
  `prepare: true` default + `fetch_types: false` + `max: 5`; direct
  Node connections keep `prepare: false` (pgbouncer requirement).
  Existing `db` import sites keep working through a forwarding proxy
  that resolves `getDb()` per access; `dbConnection.end()` in scripts
  still works. No caller rewrites.
- **Build env**: Cloudflare Builds production variables carry the real
  public prod values (Supabase URL/keys, Sentry DSN, Turnstile site key,
  VAPID public key, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`) plus the
  Workers toggles. Secrets remain runtime-only via `wrangler secret bulk`.
- **Deploy command** (Builds settings, production):
  `npx wrangler deploy --minify --upload-source-maps=false && npx opennextjs-cloudflare populateCache`
- **Observability**: `[observability] logs enabled` (kept from #225);
  sourcemap upload disabled on production deploys.

## Verification

1. GitHub CI: check/test/integration/build (self-hosted + next build).
2. CF production build succeeds; `wrangler` dry-run in CI stays green.
3. Smoke `https://requo.requo-app.workers.dev`: `/`, `/login`,
   `/pricing`, a public inquiry page, login redirect — all 200s.
4. Worker Logs: no hang cancellations, no dummy-cache errors.
5. Custom-domain routes (`requo.app`, `www`) added in a follow-up PR;
   cutover only after (3)+(4). Vercel remains rollback until soak passes.

## Explicitly deferred (separate follow-ups, not patches)

- Browser Rendering for PDF/PNG export (Playwright path stays Node-only;
  feature must degrade gracefully on Workers until then).
- R2 migration for incremental cache if/when a payment method is added.
- Preview deployments re-enable once sourcemap size is solved.
- Whole-app optimization pass (bundle diet, image diet, query audit,
  vite-plus removal) after the deploy path is stable.

## Risks

- KV eventual consistency can serve a stale tag-invalidated entry
  briefly; acceptable for this app's revalidation pattern, revisit with R2.
- `getDb()` proxy forwarding is less direct than migrating every caller;
  accepted to keep this change surgical and reversible. Callers may
  migrate to `getDb()` opportunistically later.
- Hyperdrive free allowance is 100k queries/day; dashboard traffic at
  current scale is far below that.


## Addendum 2026-12-15: incremental cache is Static Assets, not KV

Deploy-time populateCache rewrites every KV entry and exhausted the
free-plan KV write quota (1000/day), failing deploys. Incremental cache now
uses Workers Static Assets (read-only, populated via asset upload) with
cache interception; DO tag cache and DO queue are unchanged. Trade-off:
prerendered entries refresh on deploy, not via runtime revalidation —
acceptable here (no time-based ISR; content changes via deploys; dynamic
routes unaffected).
