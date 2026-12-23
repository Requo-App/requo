# Upgrading a self-hosted installation

This release makes deployment decisions configurable without source edits.
Existing installations keep their behavior unless they opt in.

For the 0.2.0 release, read the "Required settings" and "Breaking changes" at
the top of [CHANGELOG.md](../../CHANGELOG.md) first: self-hosted background jobs
now default to the built-in PostgreSQL worker, the production Compose stack no
longer runs Inngest, server-rendered PDF/PNG exports need the optional browser
service, and S3 buckets need CORS `PUT` for uploads.

## What changes by default

Nothing for a Cloud deployment (`REQUO_DEPLOYMENT_MODE=cloud` or unset): the
checked-in defaults under `config/` reproduce the previous catalog, routing,
limits, identity, and feature flags verbatim.

A self-hosted installation that previously set `REQUO_DEPLOYMENT_MODE=self-hosted`
gains the following defaults:

| Surface | Previous | New default | Restore previous behavior |
| --- | --- | --- | --- |
| Marketing pages | Rendered | Gated (404); minimal landing at `/` | `REQUO_MARKETING_ENABLED=true` |
| Legal pages | Requo Cloud copy | `external` mode | `REQUO_LEGAL_MODE=requo` (only if you are Requo) |
| Brand | Requo wordmark/glyph | Neutral "Service Hub", no glyph | Set `REQUO_PRODUCT_NAME`, `REQUO_LOGO_URL`/`REQUO_LOGO_MODE=glyph` |
| Email domain | `test.requo.app` fallback | No default | Set `EMAIL_DOMAIN` or `EMAIL_FROM_DEFAULT` |
| Analytics | No scripts | No scripts | Not applicable (`REQUO_ANALYTICS` supports only `none`) |
| Entitlement policy | Derived from billing | `full` without billing | `REQUO_ENTITLEMENT_POLICY=plans` |
| CSP vendor origins | Always allowed | Conditional on integrations | `REQUO_CSP_*` extra origins |

## Migration steps

1. Set an identity in the runtime environment (or mounted config file): at
   minimum `REQUO_PRODUCT_NAME` and `REQUO_SUPPORT_EMAIL`, plus legal URLs if
   you use `REQUO_LEGAL_MODE=external`. Branding, metadata, discovery files,
   legal pages, browser public settings (`NEXT_PUBLIC_*`), and CSP origins are
   resolved at runtime; no rebuild is required. Restart the process after
   changing them.
2. Run `npm run config:check`. Fix any field-level error before deploying. The
   command prints a public brand fingerprint — record it so configuration drift
   between environments can be detected.
3. Apply migrations: `npm run db:migrate`. Migration `0050_embedding_metadata`
   adds two nullable columns; old rows keep `NULL` metadata and fall back to
   lexical retrieval until backfilled.
4. If you changed the embedding model or dimensions, run
   `npm run db:backfill-embeddings`. It is additive and safe to re-run; old
   vectors are replaced only after a new embedding is produced.
5. If you want the full Cloud marketing site, set
   `REQUO_MARKETING_ENABLED=true`. Most self-hosters should leave it off.
6. Restart the process. Configuration is resolved once per process; provider
   clients and database connections are not hot-reloaded.

## Rollback

Every phase is flag-based or additive. To roll back:

- Set `REQUO_MARKETING_ENABLED=true` to restore the full site.
- Set `REQUO_LEGAL_MODE=requo` only if you are entitled to Requo's legal copy.
- Unset `REQUO_CONFIG_FILE` / `REQUO_AI_CONFIG_FILE` and inline JSON overrides to
  return to checked-in defaults.
- The AI catalog move was data-only; reverting the phase restores the
  TypeScript data. Migration 0050 is additive and old code ignores the columns.

## Demo data

`npm run db:seed` is an explicit developer action and never runs on startup.
Set `SEED_PROFILE=none` to make it a no-op, or `demo` (the default) to seed the
demo businesses and quote content. Never seed demo data into a production
installation.

## CI equivalent

The repository CI runs a `build-self-hosted` job with a custom identity and no
AI/billing keys, plus `npm run config:check`, so configuration drift is caught
before release.
