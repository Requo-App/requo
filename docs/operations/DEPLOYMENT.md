# Deployment Reference

This is a concise map of the checked-in deployment topology. Detailed provider
setup lives in [Deployment Setup](../setup/deployment.md); database rollout is
documented in [Database Migrations](../database-migrations.md).

The same build serves two deployment modes selected by
`REQUO_DEPLOYMENT_MODE` (`cloud` or `self-hosted`). Requo Cloud keeps
subscription billing; self-hosted disables the Cloud billing routes, jobs, and
UI and needs no Polar credentials. See
[Requo Self-Hosted](../self-hosting.md).

## Topology

- The application is a Next.js App Router deployment. Production runs on
  Cloudflare Workers via OpenNext (`requo.app` custom-domain routes);
  self-hosted installs run as Node.js 24 via Docker or VPS (root `Dockerfile`).
  See [Deployment Setup](../setup/deployment.md) for the authoritative
  production topology, bindings, and rollback procedure.
- Inngest schedules the quote-expiry, subscription-expiry, token-log-cleanup,
  approval-expiry, and inquiry-upload-cleanup jobs daily, along with all other
  recurring tasks. The legacy `/api/cron/*` routes remain for one release for
  older self-hosted schedulers.
- PostgreSQL is the application database. Supabase provides storage and
  Realtime integrations. Inngest handles registered event-driven and cron
  functions through `/api/inngest`.
- Polar, transactional email providers, AI providers, Upstash Redis, and web
  push are external services configured by environment variables when used.

## Build and migrations

`npm run build` runs `next build`. `npm run db:migrate:strict` runs before the new build is promoted in the
deploy pipeline; strict migration mode requires
`DATABASE_MIGRATION_URL` and rejects the pooler port. Keep application runtime
`DATABASE_URL` separate from the direct migration connection where required.
Never edit committed migrations. Verify the selected target and migration
state before deployment; no rollback guarantee is encoded by this repository.
Migrations run before the new build is promoted, so the previous deployment
still needs to run against the migrated schema. Keep changes backward-compatible
and defer destructive steps to a later release; see
[Database Migrations](../database-migrations.md).

## Configuration and operations

Runtime names and validation are in `lib/env.ts`; the safe inventory is
`.env.example`. Required values vary by enabled provider and feature. Do not
copy secrets into docs or logs. Keep Better Auth URL/origins, Supabase storage
and Realtime settings, Inngest keys, Polar server/products/webhook secret, and
email sender/provider settings aligned with the deployment.

Inngest schedules and event functions are registered in
`lib/inngest/functions/` and own all recurring work. Legacy `/api/cron/*`
route handlers require `CRON_SECRET` and remain for one release for older
self-hosted schedulers. The
[scheduler ownership inventory](SCHEDULER-OWNERSHIP.md) is the authoritative
list of schedules, re-run safety, and failure visibility for each recurring
task. Verify the Inngest dashboard after changing job registration or
schedules. Provider dashboards are authoritative for external service health
and quotas.

Server logs are structured JSON and carry a correlation ID; production
Worker Logs are enabled in `wrangler.toml` (`[observability]`). See
[Observability and correlation IDs](OBSERVABILITY.md) for the fields, sources,
and diagnosis steps. The repository does not configure a log drain or alert
routing, and does not document a general distributed tracing setup. The
Worker rollback procedure is documented in
[Deployment Setup](../setup/deployment.md#rollback). For provider-specific steps, see
[`docs/setup/`](../README.md#setup-guides).
