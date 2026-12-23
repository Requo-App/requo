# Contributing to Requo

Thanks for considering a contribution. Requo is SaaS for service businesses (inquiry → quote → follow-up → invoice, manual payments only).

## Ground rules

- Read `AGENTS.md` first, then the relevant doc in `docs/` (`architecture.md`, `domain.md`, `data.md`, `authentication.md`, `frontend.md`, `DESIGN.md`).
- `app/` stays thin (routes only). Product logic lives in `features/`. Infra lives in `lib/`. Reuse `components/ui/*` + `components/shared/*` before custom markup.
- Preserve tenant isolation: every business query filters by `businessId` via `getBusinessActionContext`. Never trust IDs from client/URL alone.
- Better Auth only. All AI through `lib/ai/`. Never write `businesses.plan` directly (via `lib/billing/subscription-service.ts` only).
- Never filter navigation by plan (role only). Gate paid features with `features/entitlements/` + server-side `hasFeatureAccess`.
- Keep diffs small and feature-scoped. Do not invent APIs, fields, env vars, or services.

## Local setup

Cloud Supabase (fill `.env.local` with cloud Supabase + database values):

```bash
cp .env.example .env.local
npm install
npm run db:migrate
npm run dev   # app + Inngest
```

Local services (Supabase CLI + Docker; app and Inngest run on the host):

```bash
cp .env.example .env.local   # local values from `npx supabase status`
npm run services:up          # Supabase + Redis
npm run db:local:setup
npm run dev:local            # services (if needed) + app + Inngest
```

For inbound webhooks, add `NGROK_AUTHTOKEN` to `.env.local` and use
`npm run dev:tunnel` or `npm run dev:local:tunnel`. See `docs/setup/local.md`
for full setup, `docs/setup/deployment.md` for deploy, and
`docs/setup/billing.md` for Polar.

## Verification

```bash
npm run check
npm run test
npm run test:integration
npm run build
npm run test:e2e:smoke
```

Update tests when behavior changes. Update `docs/` when architecture or behavior changes materially.

## Pull requests

- One logical change per PR, with a clear description and test plan.
- Ensure `npm run check` and `npm run test` pass.
- `main` is protected by the repository ruleset `protect main`, which requires these checks before merge: `check (lint + typecheck + audits + catalog)`, `test (unit + components)`, `integration (real Postgres)`, `e2e (Playwright smoke)`, `build (next build)`, `docker (self-hosted image smoke)` and `opennext build`.
- For DB changes: `db:generate` → `db:migrate` → commit together. Never edit committed migrations in `drizzle/`.

## Releases

Releases follow semantic versioning (`vMAJOR.MINOR.PATCH`). Before tagging:

1. Bump `version` in `package.json` and `package-lock.json`.
2. Move the changelog entries into a `## [x.y.z] - YYYY-MM-DD` section with `### Required settings` and `### Breaking changes` at the top (write `None.` when there are none).
3. Merge with green CI, then push the `vX.Y.Z` tag.

The tag publishes the multi-arch image and creates a GitHub release from the matching CHANGELOG section; the release job fails if the tag, `package.json`, or required changelog headings do not match. CI also tests upgrading from the previous release's published image with real data.

## Contributor terms

Requo is licensed under AGPL-3.0-only. No DCO or CLA is in force yet: the maintainer will choose between a Developer Certificate of Origin (DCO) and a Contributor License Agreement (CLA) with legal advice before accepting larger outside contributions, especially if a commercial license may be offered. Until that choice is documented here, small fixes and documentation changes are welcome under the repository license; ask before sending a larger contribution.
