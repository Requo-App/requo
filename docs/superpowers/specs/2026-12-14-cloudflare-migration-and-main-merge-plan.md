# Plan: Cloudflare migration (off Vercel) + landing all pending work on `main`

Status: **plan only — nothing executed yet.**
Owner decisions baked in: no more Vercel hosting (Cloudflare Workers instead);
`main` history stays clean via squash merges with `(#PR)` subjects;
session/branch work lands as small PRs, not one mega-commit.

## 0. Verified current state (2026-12-14)

- `main` history is already squash-style: one commit per PR, subject ends `(#NN)`.
  Repo allows squash / merge-commit / rebase; `deleteBranchOnMerge` is off.
- Branch `chore/codespace-dev-setup` = **116 commits ahead of `main`, 0 behind**.
  It contains the full stacked-PR chain plus all recent session work.
- Open PRs:
  - Stacked chain (each based on the previous): #203 `chore/deps-security-fixes`
    → #204 `feat/quotes-scope-contract` → #205 `feat/inquiries-critical-intake`
    → #206 `feat/admin-email-retry` → #207 `feat/ai-routing-telemetry`
    → #208 `feat/admin-smtp-quota` → #209 `fix/quotes-revalidate-cache`
    → #210 `docs/real-user-audit` → #211 `fix/ai-retire-dead-model`.
  - Dependabot → `main`: #213, #214, #215 (all MERGEABLE).
  - #77 `feat-payment-tracker` (PayMongo/Stripe/PayPal) → `main`: **CONFLICTING
    and obsolete** — PayMongo was deliberately removed from the repo.
- CI on stack PRs: build / check / test / integration **pass**;
  **e2e smoke fails on #203 and #211** — must be understood before merging.
- Prod today: **Vercel**, only `main` deploys (`vercel.json`).
  Prod Supabase DB was already recreated (Singapore) and migrated in an earlier
  session, including migration `0052` (PayMongo removal) — code/DB alignment
  must be re-verified before merges (step 4.0).
- `prod.env` (local, gitignored) holds harvested production credentials.
  `EMAIL_*` is still empty: Resend domain `notifications.requo.app` is
  unverified pending DNS in the requo Cloudflare account.

## 1. Domain: confirm, then transfer to the requo Cloudflare account

**Confirmation result (checked in browser, both accounts):**

- requo account (`requo.app@gmail.com`): **zero zones, zero registrations**
  ("No domains registered with Cloudflare yet").
- marklouie.dev account: `requo.app` zone still lives there.

So the domain is **not** in the requo account yet. Transfer steps:

1. Back up current DNS (already exported this session:
   `requo-app-dns-export.txt` in the local temp folder — 82 records).
2. In marklouie.dev account: move/transfer the `requo.app` zone to the requo
   account (dashboard zone transfer; note any DNSSEC state first).
3. In requo account: confirm zone active (nameservers at registrar may need
   the standard Cloudflare nameserver swap if the zone was re-added instead
   of transferred — transfer preserves this).
4. Replicate/verify records in the requo zone against the export, especially
   MX/TXT (Google + SES `send.mail`/`send.test`).
5. Add Resend records for `notifications.requo.app` (DKIM/SPF/DMARC values
   from the Resend requo account), verify the domain in Resend, then fill
   `EMAIL_*` in `prod.env` (step 2).

## 2. Environment: `prod.env` → Cloudflare Workers

Target runtime: Next.js on Workers via the OpenNext Cloudflare adapter.
Mapping principles:

- **Secrets** (Workers secrets via `wrangler secret` / dashboard): everything
  credential-shaped in `prod.env` — `BETTER_AUTH_SECRET`, `APP_TOKEN_HASH_SECRET`,
  `CRON_SECRET`, `AI_CANARY_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`,
  `SUPABASE_JWT_SECRET`, `RESEND_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`
  (once harvested), `OPENROUTER_API_KEY`, `CLOUDFLARE_API_TOKEN`,
  `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `INNGEST_EVENT_KEY`,
  `INNGEST_SIGNING_KEY`, `UPSTASH_REDIS_REST_TOKEN`, `VAPID_PRIVATE_KEY`,
  `TURNSTILE_SECRET_KEY`, `GOOGLE_CLIENT_SECRET`.
- **Vars** (non-secret, `wrangler.toml [vars]` / dashboard vars): URLs, IDs,
  modes — `REQUO_DEPLOYMENT_MODE=cloud`, `BETTER_AUTH_URL=https://requo.app`,
  `NEXT_PUBLIC_APP_URL`, Supabase URL + publishable/anon keys (public by
  design), `CLOUDFLARE_ACCOUNT_ID`, Polar product IDs, `POLAR_SERVER=production`,
  Inngest app id, Upstash URL, Sentry DSN (public), Turnstile site key,
  `EMAIL_*` senders, VAPID public key.
- **Build-time** `NEXT_PUBLIC_*` values must be present at `next build` time
  in the deploy pipeline (same values as above).
- **Database:** `DATABASE_URL` / `DATABASE_MIGRATION_URL` stay Supabase
  Postgres; on Workers use **Hyperdrive** in front of the Supabase pooler and
  inject the connection string as a binding-derived secret. Migrations keep
  running from CI/CLI with `DATABASE_MIGRATION_URL` (never from Workers).
- **Google OAuth:** new secret from `prod.env` replaces the old `****lsGg`
  secret at cutover; delete the old secret only after the new deploy verifies.

## 3. Hosting migration: Vercel → Cloudflare Workers

1. Add `@opennextjs/cloudflare` + `wrangler` config (`wrangler.toml`/`.jsonc`):
   Worker named for prod, compatibility date/flags per OpenNext docs,
   custom-domain route for `requo.app` (+ `www` redirect rule if wanted).
2. Remove Vercel-only pieces:
   - `@vercel/analytics` + `@vercel/speed-insights` (root layout) — drop both.
   - `vercel.json` (deploy gate + crons) — replaced by step 3.
   - `VERCEL_URL` preview-origin logic in auth/SEO helpers — replace with
     the public app URL / forwarded host on Workers.
3. **Cron:** the 5 daily `/api/cron/*` routes move to Cloudflare Cron Triggers
   hitting the same paths with `Authorization: Bearer $CRON_SECRET`
   (or migrate to Inngest scheduled functions — triggers are the smaller change).
4. **Region pricing:** `/pricing` reads `cf-ipcountry` on Cloudflare
   (already supported alongside `x-vercel-ip-country`) — no code change expected.
5. Deploy current `main` to Workers **first** (parity check before any merges):
   `npm run build` (OpenNext) → `wrangler deploy` via CI or manually;
   attach custom domain; smoke `/`, `/login`, `/pricing`.
6. **Rollback:** Vercel project stays untouched until cutover is verified;
   rollback = point `requo.app` DNS back to Vercel. Delete Vercel project
   only after a clean soak period.
7. Update `docs/setup/deployment.md` (prod path = Workers) in the same change
   that flips hosting.

## 4. Commits plan: landing everything on `main` (squash, `(#NN)` each)

Order matters: hosting first (step 3) so merges deploy through Cloudflare.

0. **Pre-flight (no merges yet):**
   - Investigate e2e smoke failures on #203/#211 (flaky vs real).
   - Verify prod DB vs migration `0052` state (code/DB alignment).
   - Full CI on `chore/codespace-dev-setup` tip.
1. **Close #77** as superseded (PayMongo removed; Stripe/PayPal not wanted).
2. **Dependabot #213/#214/#215:** squash-merge each. Check overlap with #203's
   dependency pins first; if conflicting, merge stack first and rebase these.
3. **Stack bottom-up:** squash-merge #203 → #204 → … → #211 in order,
   retargeting each PR's base to `main` after its parent merges.
   CI (incl. e2e) must be green per merge; each squash is one revertible
   commit on `main` carrying its `(#NN)`.
4. **Session work as small PRs** (cherry-picked/hand-built on post-stack `main`,
   not one mega-squash of the branch):
   - PR-A: PayMongo removal incl. migration `0052` (`dfaea946`) — first,
     to realign code with the already-migrated prod DB.
   - PR-B: Codespace devcontainer + sshd + `prod.env` gitignore.
   - PR-C: Turbopack `use client` fix + marketing polish series
     (showcase/inks, secondary buttons, preview stage, how-it-works,
     features/FAQ, CTA panel, skeleton/footer/strip, FAQ sticky offset).
5. **Prod env cutover** with the merges: apply `prod.env` to Workers secrets/
   vars (step 2), merge in a low-traffic window, smoke login/pricing/checkout,
   then delete the old Google OAuth secret.
6. **Cleanup:** delete merged head branches (or enable auto-delete),
   update `docs/setup/deployment.md` + billing cutover docs, note the
   remaining prod gaps (Groq prod key = owner login; NVIDIA prod key =
   email verification click) as follow-ups, not merge blockers.

## 5. Verification gates + rollback

- Per merge: CI green (build/check/test/integration/e2e), Vercel→Workers
  deploy healthy, smoke `/login` + `/pricing`.
- Per squash commit on `main`: revertable in one commit if prod misbehaves.
- Hosting cutover rollback: DNS back to Vercel (step 3.6).
- Domain transfer rollback: DNS export (step 1.1) re-applied in marklouie zone.

## 6. Decisions

- Hosting: **Workers (OpenNext), no Vercel** — decided by owner.
- History: squash `(#NN)` per PR — decided by owner; repo already works this way.
- Assumed in this plan (flag if wrong): close #77; session work split into
  PR-A/B/C above; migrate hosting on current `main` before stack merges.
