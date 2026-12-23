# Dashboard database query budget

Requo Cloud's free Hyperdrive allowance is 100,000 queries per day, and cached
queries count. The dashboard therefore treats query count per page load as a
budget, not only as a latency concern.

## Measured page loads (2026-12-23, local production image)

Measured with a fresh self-hosted account after onboarding, requesting each
dashboard page once with PostgreSQL `log_statement = 'all'` and counting
statements logged during the page request:

| Page | Statements on a cold request |
| --- | --- |
| Home | 5 |
| Inquiries | 9 |
| Quotes | 8 |
| Invoices | 6 |
| Follow-ups | 10 |
| Payments | 7 |
| Products | 5 |
| Services | 7 |
| Quote library | 7 |
| Discussions | 7 |
| Analytics | 42 log lines; ~25 statements |
| Assistant | 5 |
| Notifications | 8 |

`"use cache"` entries avoid repeats on warm reads; the table is the cold path
that matters for the daily query budget. Analytics is the heaviest page
because it composes the overview, usage and attention queries. Toolbar,
content and overview all share the same cached business meta
(`getAnalyticsBusinessMeta`), which is deduplicated per request with
`React.cache` to avoid repeating the business/subscription lookup.

The shell adds a notification query and a business access lookup to every
page. Keep new dashboard queries behind `"use cache"` with the business cache
tags so a save can still clear them, and avoid adding uncached per-render
queries to shared layout slots.

## Reproducing a count

On a disposable Postgres instance, enable statement logging and request the
page against a production build. On Debian/Ubuntu PostgreSQL:

```sql
ALTER SYSTEM SET log_statement = 'all';
SELECT pg_reload_conf();
```

Request the page, then read the statements between the request timestamps in
the PostgreSQL log. Reset with `ALTER SYSTEM RESET log_statement;` and
`SELECT pg_reload_conf();` afterwards. Do not leave full statement logging on
production.
