# Proper OpenNext Worker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace patch-by-patch Workers fixes with the complete documented OpenNext production configuration, verified end-to-end on workers.dev.

**Architecture:** Single Worker; KV incremental cache + DO-sharded tag cache + DO queue; Hyperdrive Postgres with per-request `getDb()`; deploy via wrangler + `populateCache`; real public build vars.

**Tech Stack:** Next.js 16.5, @opennextjs/cloudflare 1.21, Wrangler 4, Hyperdrive, Workers KV, Durable Objects.

**Spec:** `docs/superpowers/specs/2026-12-15-proper-opennext-worker-design.md`

## Global Constraints

- Free tier only: no R2 (requires billing card), no Workers Paid features.
- Node hosts (Vercel rollback, self-host Docker) must keep working unchanged: DATABASE_URL direct path untouched.
- No secrets in committed files; Hyperdrive/KV ids are not secrets.
- Prod traffic stays on Vercel until workers.dev smoke + logs are clean.

## Review Focus

- First DB query in a Worker request resolves Hyperdrive (not TCP fallback) — pinned by production host log absence of hang + smoke 200s.
- `prepare: false` must never reach Hyperdrive (hang) — pinned by options split in `lib/db/client.ts`.
- `revalidateTag` calls must not throw with DO tag cache — pinned by authenticated smoke (login → dashboard) after deploy.
- Scripts (`db:migrate`, seed) still work via direct DATABASE_URL path — pinned by integration CI job.
- Build-time public vars must be real prod values, not localhost dummies — pinned by inspecting deployed HTML asset URLs after deploy.

---

### Task 1: OpenNext caches + wrangler bindings

**Files:**
- Modify: `open-next.config.ts`, `wrangler.toml`
- Test: `npx wrangler deploy --dry-run` in CI workflow

- [ ] Set `incrementalCache: kvIncrementalCache`, `queue: doQueue`, `tagCache: doShardedTagCache({ baseShardSize: 12 })`.
- [ ] Add KV binding `NEXT_INC_CACHE_KV` (`e562169154e842bab69c7d5e3ed847fe`), DO bindings `NEXT_CACHE_DO_QUEUE`/`NEXT_TAG_CACHE_DO_SHARDED` with `v1` sqlite migrations, `WORKER_SELF_REFERENCE` service binding.
- [ ] Commit.

### Task 2: Per-request DB client (`getDb()`)

**Files:**
- Modify: `lib/db/client.ts`, `lib/db/connection-options.ts`
- Test: `npm run typecheck`, integration CI (real Postgres)

- [ ] Add `getHyperdriveConnectionOptions()` (`max:5`, `fetch_types:false`, UTC; prepared statements stay enabled).
- [ ] `getDb = cache(...)` creates a new postgres-js client per request via Hyperdrive when CF context present, else direct options; `db`/`dbConnection` forward to it via proxy so existing callers are untouched.
- [ ] Verify in Codespace: tsx probe resolves direct path without throwing.
- [ ] Commit.

### Task 3: CI workflow consistency

**Files:**
- Modify: `.github/workflows/cloudflare-workers.yml`

- [ ] Dry-run step matches production flags (`--minify --upload-source-maps=false`).
- [ ] Commit.

### Task 4: Cloudflare Builds settings (ops, no commit)

- Production build vars: real public prod values from prod.env + toggles; deploy command: `npx wrangler deploy --minify --upload-source-maps=false && npx opennextjs-cloudflare populateCache`.
- Trigger production build via Builds API; smoke workers.dev; read Worker Logs (no hangs, no dummy-cache errors).

### Task 5: Cutover (follow-up PR after smoke)

- Add custom-domain routes `requo.app` + `www` to `wrangler.toml`; deploy; verify `https://requo.app` serves from Worker. Keep Vercel rollback until soak passes.
