---
name: requo-self-host
description: Requo hosting, deployment targets, and self-host configuration — Cloudflare Workers (Requo Cloud) vs Node 24 via Docker/VPS, config/env precedence, identity limits, geo headers, cron scheduling, and Docker verification. Use when changing Dockerfile/.dockerignore, deployment docs, REQUO_* config/env, deployment mode, geo/cron handling, or running production/self-hosted builds.
license: MIT
metadata:
  author: requo
  version: "1.0.0"
---

# Requo Self-Hosting

## Overview

Two hosts are first-class: **Cloudflare Workers via OpenNext** (Requo Cloud) and
**Node.js 24 via Docker/VPS** (self-hosted). The deployment mode
(`REQUO_DEPLOYMENT_MODE=cloud|self-hosted`) is orthogonal to the host.

Vercel is **not** a first-class target: no `vercel.json`, no Vercel geo order, no
Vercel analytics. Document the caveat (manual cron/geo, no local storage or
local Chromium exports) instead of adding Vercel support.

## When to Use

Use for deployment/hosting changes, `Dockerfile`/`.dockerignore`, Docker or VPS
runbooks, `REQUO_*` or `NEXT_PUBLIC_*` configuration, deployment-mode gating,
branding/legal identity wiring, geo country headers, cron scheduling, or
`docs/self-hosting/` and deployment docs.

## Core Rules

- Reuse the existing config system (`lib/config/`): inline env > mounted
  `REQUO_CONFIG_FILE` > `config/` defaults. Do not add a new adapter layer.
- Keep auth, server-side authorization, `businessId` tenant isolation, and
  secrets env-only intact. A hidden UI or proxy is not access control.
- **Cloudflare only** for first-party cloud: `wrangler.toml`, Hyperdrive,
  Browser Run, `cf-ipcountry`.
- **Self-host** uses the root `Dockerfile`: Node 24 multi-stage, build
  placeholders via `ARG`/`ENV`, Next.js `output: "standalone"` for Node builds
  only (`NEXT_CF_BUILD=1` keeps OpenNext without standalone), runtime stages
  copy `.next/standalone` + `.next/static` + `public` + `config` + `drizzle` +
  `scripts/migrate-db.mjs` + `drizzle-orm`/`postgres` for migrations, no
  Chromium in the image, non-root `node`, `LOCAL_STORAGE_ROOT=/data/storage`,
  `HOSTNAME=0.0.0.0`, `PORT=3000`, `node server.js`, and a Docker
  `HEALTHCHECK` on `/api/health`. `compose.production.yml` bundles PostgreSQL,
  one-off migrations (`db:migrate:strict` from the same image), the app,
  self-hosted Inngest, an optional Caddy HTTPS profile, and an optional
  `browser` Playwright-server profile; Redis and cron stay external. Never run
  migrations at app container start.
- `@playwright/test` must stay in `dependencies`: it connects to the optional
  Playwright browser service named by `REQUO_BROWSER_WS_ENDPOINT` (Compose
  `--profile browser` → `ws://browser:3000/`), and local development can still
  launch installed Chromium. Without a browser the app returns
  `EXPORT_UNAVAILABLE` plus the print-view fallback.
- Do not refactor custom brand-font loading or `legalConfig`; document these
  limits instead (see below).

## Geo

`lib/billing/geo-header.mjs` resolves the header name: trimmed
`GEO_COUNTRY_HEADER` override, else `cf-ipcountry`. It is the **sole** override.
`next.config.ts` bakes the `/pricing` `Vary` value at build time, so
`GEO_COUNTRY_HEADER` must be set before `next build` as well as at runtime.
`scripts/brotli-proxy.mjs` forwards and keys cache on the resolved header.
A trusted proxy must overwrite the configured header and strip untrusted default
country headers.

## Scheduled Work

- All `/api/cron/*` handlers are `GET` routes with
  `Authorization: Bearer $CRON_SECRET` (fail closed).
- Cloud schedule source is `wrangler.toml` `[triggers]`.
- Self-host Compose runs background jobs through the built-in PostgreSQL worker
  (`REQUO_JOBS_DRIVER=postgres`, `REQUO_JOBS_WORKER_IN_APP=1`); Cloud keeps
  Inngest and registers the same job registry at `/api/inngest`;
  legacy `/api/cron/*` routes remain for external schedulers for one release.
  One scheduler owner per recurring task; see
  `docs/operations/SCHEDULER-OWNERSHIP.md`.
- `REQUO_ANALYTICS` supports only `none`; no analytics scripts render.

## Identity Limits to Document, Not "Fix"

- Static metadata, `sitemap.xml`, `robots.txt`, `llms.txt`, and `NEXT_PUBLIC_*`
  values are baked at build time. `npm run config:check` prints the brand
  fingerprint to compare build vs runtime.
- `features/legal/config.ts` (`legalConfig`) is used by client/edge surfaces
  (generic error states, admin forbidden page) and reads `REQUO_*` env directly
  with Requo defaults. Mounted config-file identity overrides do not reach it;
  mirror values in env.
- `app/layout.tsx` hardcodes the bundled ApfelGrotezk `localFont()` calls;
  `REQUO_BRAND_FONT` / `REQUO_BRAND_FONT_URL` are not wired yet.
- `wrangler.toml` comments must stay cloud-only; self-host Node ignores
  Hyperdrive/Browser bindings and uses `DATABASE_URL` + the optional browser
  service (`REQUO_BROWSER_WS_ENDPOINT`) or locally installed Chromium.

## Verification

Use commands verified in `package.json` and run where the environment supports
them (e.g. Cloud Shell for Docker/builds):

1. `npm run config:check`
2. `npm run check`
3. `npm run test` (plus targeted `tests/unit/geo-header.test.ts`,
   `tests/unit/brotli-proxy.test.ts`, `tests/unit/config.test.ts`)
4. `npm run audit:configurability`
5. Default build and self-hosted build (`REQUO_DEPLOYMENT_MODE=self-hosted` with
   custom identity/no AI or billing keys)
6. Self-hosted standalone build and Docker build + container smoke (`/`,
   `/login`, Docker `HEALTHCHECK`, graceful SIGTERM shutdown, optional browser
   service availability)
7. For DB/auth/workflow changes: `npm run test:integration`; route wiring:
   `npm run build`; covered journeys: `npm run test:e2e:smoke`

If Docker or the optional browser service cannot be verified, say so explicitly.
Never claim a command passed unless it ran.

## References

- `docs/self-hosting.md` — host matrix, infrastructure, Docker/VPS, geo, cron
- `docs/self-hosting/{configuration,branding,legal,marketing,ai,operations,migration}.md`
- `docs/setup/deployment.md` — Cloudflare production topology and rollback
- `docs/operations/{DEPLOYMENT,SCHEDULER-OWNERSHIP}.md`
- `docs/database-migrations.md` — deploy-time `db:migrate:strict`, no startup migrations
- `docs/engineering/{DEVELOPMENT,property-invariants}.md`
- `docs/technical-debt.md` — known identity wiring gaps

## Red Flags — STOP

- Adding `vercel.json`, a Vercel geo fallback, or `@vercel/analytics`
- Scheduling cron with `POST` or reading `vercel-build`
- Running migrations or bundling Postgres/Redis/Inngest in the app image
- Adding a new config adapter instead of extending `REQUO_*`/`lib/config`
- Hardcoding Requo identity in enforced self-hosted paths (the
  `audit:configurability` guard fails on this)
- Forgetting build-time `GEO_COUNTRY_HEADER` or `NEXT_PUBLIC_*` when changing
  `/pricing` caching or static identity
