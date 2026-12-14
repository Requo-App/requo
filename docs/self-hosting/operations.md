# Operations on self-hosted installs

## Jobs and cron

`vercel.json` defines the Cloud schedule. The same endpoints exist as routes
protected by `CRON_SECRET`. On a non-Vercel host, schedule them with your
system scheduler:

```bash
curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" \
  https://quotes.example.com/api/cron/expire-quotes
```

Routes: `expire-quotes`, `expire-subscriptions`, `token-log-cleanup`,
`expire-approvals`, `cleanup-inquiry-uploads`. A systemd timer or Kubernetes
CronJob can call these on the same cadence as `vercel.json`.

Use `INNGEST_APP_ID` to avoid collisions when several installs share an Inngest
account. `INNGEST_BASE_URL` targets a self-hosted Inngest server where the SDK
supports it.

## Analytics

`@vercel/analytics` and `@vercel/speed-insights` render only when
`REQUO_ANALYTICS=vercel` or `VERCEL=1`. The default on self-hosted installs is
`none`. To add another analytics script, expose its origin through
`REQUO_CSP_SCRIPT_SRC` and render a small component; no generic analytics
adapter is included.

## Cache and rate limits

Upstash-compatible REST is the only remote cache transport. It is optional:
caches, cooldowns, and rate-limit mirrors degrade to in-process state or the
database. Without Redis, caches are per-instance (a near-zero hit rate on
serverless) and rate-limit durability is reduced. A generic Redis TCP driver
is out of scope.

## Health checks

Admin health checks report generic categories (`database`, `storage`, `email`,
`ai`, `jobs`, `cache`, `billing`, `push`) with `pass`/`fail`/`warn`/`skip` and a
safe message. AI reports configured provider IDs and model counts, not vendor
marketing names. The read-only "Resolved configuration" panel shows drivers,
feature flags, and an identity summary — never secrets.

Configuration is resolved once per process. Changes require a restart; no
provider client or database connection is hot-reloaded.

## Security

`REQUO_CSP_*` origins are validated at startup. Only `https:` is accepted for
script/style/frame/img, and `https:`/`wss:` for connect. Wildcards, `data:`,
and `unsafe-eval` additions are rejected. Have a security review performed
before adding a new origin. Config files must be readable but not writable by
the web process.
