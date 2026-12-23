# Operations on self-hosted installs

## Jobs and cron

Self-hosted installs run background jobs in a built-in PostgreSQL worker
(`REQUO_JOBS_DRIVER=postgres`, the default when `REQUO_DEPLOYMENT_MODE=self-hosted`).
The worker starts with the app (`REQUO_JOBS_WORKER_IN_APP=1` by default). It
uses a PostgreSQL advisory lock so only one instance schedules cron jobs, and
row locking (`FOR UPDATE SKIP LOCKED`) so multiple app or worker containers can
process jobs safely. Failed jobs retry with backoff; jobs left running by a
crashed worker are recovered after ten minutes. Scheduled work runs the same
job registry as Cloud, and Cloud keeps Inngest (`REQUO_JOBS_DRIVER=inngest`).

For larger installs, add dedicated worker containers with the Compose `worker`
profile (the same image, no public port):

```bash
docker compose --env-file .env.self-hosted -f compose.production.yml \
  --profile worker up -d
```

Set `REQUO_JOBS_WORKER_IN_APP=0` on the app service to disable its in-process
worker when running worker-only containers. Every worker uses the same
`DATABASE_URL`.

Administrators can inspect waiting, failed, and recent jobs and retry failed
jobs at `/admin/jobs`. Retrying resets attempts and queues the job immediately.

The legacy `/api/cron/*` routes remain for one release for existing external
schedulers. They are `GET` routes protected by `Authorization: Bearer
$CRON_SECRET`:

```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" \
  https://quotes.example.com/api/cron/expire-quotes
```

Routes: `expire-quotes`, `expire-subscriptions`, `token-log-cleanup`,
`expire-approvals`, `cleanup-inquiry-uploads`. Turn off any external cron
schedule for these routes once the built-in worker is running so the same task
is not scheduled twice.

For the full job inventory and ownership rules, see
[scheduler ownership](../operations/SCHEDULER-OWNERSHIP.md).

## Analytics

`REQUO_ANALYTICS` currently supports only `none`; no analytics scripts render
in any deployment. To add another analytics script, expose its origin through
`REQUO_CSP_SCRIPT_SRC` and render a small component; no generic analytics
adapter is included.

## Cache and rate limits

Upstash-compatible REST is the only remote cache transport. It is optional:
caches, cooldowns, and rate-limit mirrors degrade to in-process state or the
database. Without Redis, caches are per-instance (a near-zero hit rate on
serverless) and rate-limit durability is reduced. A generic Redis TCP driver
is out of scope.

## Health checks

For orchestrator and load-balancer liveness probes, `GET /api/health` returns
`200 {"status":"ok"}` with no configuration details. The self-hosted Docker
image carries a `HEALTHCHECK` that probes this route, and Compose uses the same
endpoint. The standalone server closes its listener cleanly on `SIGTERM` and
`SIGINT`; Compose runs with `init: true` so container stops are graceful.

PDF/PNG document exports connect to the Playwright browser server named by
`REQUO_BROWSER_WS_ENDPOINT` (the Compose `browser` profile provides
`ws://browser:3000/`). Without it the slim image returns an `EXPORT_UNAVAILABLE`
JSON response with the print-view URL, and the UI offers "Print instead".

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
