# Requo Technical Debt

Open inconsistencies plus resolved items kept as a record. Only the **Remaining** items are actionable; resolved items stay for context.

## 0. Deployment configurability (phased)

- **Resolved — Phase 0/1/2 foundation and AI data.** `lib/config/` loads and
  validates inline env, a mounted file, and checked-in defaults under
  `config/`. The model catalog, routing, providers, embeddings, and extraction
  identifiers are data in `config/ai.catalog.json`; `lib/ai/catalog.ts`,
  `routing-profiles.ts`, `registry.ts`, `model-options.ts`, and the capacity
  selector derive from it while keeping their historical exports. Cloud
  defaults are generated verbatim from the pre-change TypeScript data.
- **Resolved — Phase 3/4 identity and gating.** Identity, legal mode, and email
  sender come from config; brand components receive identity through a provider.
  Cloud marketing routes are gated by `REQUO_MARKETING_ENABLED` (default off for
  self-hosted), with a minimal landing at `/` and external/generic legal modes.
- **Resolved — Phase 5/6 limits and integrations.** Plan limits, trial length,
  and entitlement policy are configurable; CSP origins, analytics settings
  (`none` only), social providers, the Inngest app ID, and admin health labels
  are derived from resolved config. A read-only resolved-config panel is shown
  in admin.
- **Remaining — identity wiring gaps.** `REQUO_BRAND_FONT` /
  `REQUO_BRAND_FONT_URL` are resolved in config but `app/layout.tsx` still
  hardcodes the ApfelGrotezk `localFont()` files. Client/edge surfaces that
  import `legalConfig` (`features/legal/config.ts`) read `REQUO_*` env vars
  directly with Requo defaults instead of `lib/config`, so mounted config-file
  identity overrides do not reach them. Documented in
  `docs/self-hosting/branding.md` and `legal.md`.
- **Resolved — Phase 7/8 embeddings and docs.** Embeddings resolve the provider
  from config (Google and OpenAI-compatible). Migration `0050_embedding_metadata`
  adds nullable model/dimension columns; retrieval skips mismatched vectors,
  and `npm run db:backfill-embeddings` re-embeds them additively. Self-hosting
  guides live under `docs/self-hosting/` with an example config and a
  `npm run audit:configurability` guardrail.
- **Resolved — extraction adapters.** `features/importer/extraction-adapters.ts`
  defines the `{ pdf, images, jsonMode }` capability interface. The Gemini
  adapter keeps native PDF/vision/JSON mode; an OpenAI-compatible adapter
  handles text and vision and converts PDFs locally with `unpdf` rather than
  sending bytes it cannot read. Unsupported providers are skipped and the UI
  gets a clear disable message. Covered by
  `tests/unit/ai-extraction-capabilities.test.ts`.
- **Resolved — enforcement audit.** `npm run audit:configurability` now fails
  on deployment-specific literals in enforced self-hosted-rendered paths and
  is wired into `npm run check`; `--report-only` retains the full inventory.
  A `build-self-hosted` CI job validates config and builds with a custom
  identity and no AI/billing keys.

## 1. Duplicated `0021` migration prefix

- Evidence: `drizzle/0021_invoice_payment_tracking.sql` + `drizzle/0021_invoice_notifications.sql` (30 files total; no `0019`).
- Affected: migration ordering / history readability.
- Impact: low today (Drizzle applies journal order), but the next `db:generate` numbering needs care to avoid a third collision.
- Direction: leave history untouched (never edit committed migrations); verify the next generated prefix sequences correctly.

## 2. ~~Unused `quote_post_acceptance_status` enum~~ (resolved)

- Evidence: was defined in `lib/db/schema/quotes.ts`; zero references in `lib/`, `features/`, `app/`.
- Resolved: the declaration was removed and `drizzle/0030_omniscient_cassandra_nova.sql` drops the type. The column and its index were already dropped back in `0012_remove_jobs_invoices_automations.sql`, and no table, policy, or view referenced the type, so the drop is data-free. Post-acceptance state continues to live on invoices, not this enum.

## 3. BoardUI / shadcn duality (migrated — issue #73)

- Was: `components/base/*` + `components/application/` + `components/foundations/` alongside `components/ui/*`; the migration is complete and the old component families were removed.
- Resolved: all 40 BoardUI modules recreated 1:1 as shadcn-style components (`cva` + `cn`, identical classes/DOM/props) under `components/shared/*`; old dirs deleted; `@/utils/cx` folded into `cn` (`lib/utils.ts` carries the type-scale merge group) and removed. `app/globals.css` token layer stays (`components/ui/*` uses it).

## 4. Legacy styling debt (already tracked in `DESIGN.md`)

- Evidence: `DESIGN.md` Cleanup Targets: remaining `space-y-*`/`space-x-*` stacks, arbitrary radii/shadows; quote editor `<form>` carries the raw `dashboard-detail-layout` grid class because the shared wrapper cannot wrap forms yet.
- Affected: visual consistency, density audit (`audit:density`).
- Impact: low-medium (cleanup, not behavior).
- Direction: migrate opportunistically per `DESIGN.md` rules; promote repeating values into tokens/shared classes instead of one-off fixes.
- **Resolved — status colour.** `components/shared/status-badge.tsx` now owns the single tone → class map. The eight per-domain class maps and their 222 `!important` tokens are gone; quotes, inquiries, invoices, follow-ups, businesses, the admin console, the assistant tool-result cards, and the settings service pills all compose `StatusBadge`. `scripts/audit-status-tokens.ts` (wired into `check:seo`) enforces it.
- **Resolved — raw palette on the quote feature's semantic surfaces.** `features/quotes/components/ai-pricing-review-panel.tsx`, `send-quote-dialog.tsx`, `public-quote-interactive-column.tsx`, `public-quote-preview-interactive-column.tsx` and `revision-request-feedback.tsx` now compose `--warning` / `--success` / `--destructive` instead of raw amber/emerald/red utilities.
- **Resolved — raw palette on non-pill surfaces.** The archived-record banner, upgrade accent, quote-editor alerts, public quote option cards, marketing illustrations, and status tones now resolve through semantic, status, or preview tokens. The remaining colour literals are static surfaces that cannot follow the theme (email HTML, PDF, canvas service thumbnails, brand marks, Open Graph, standalone error pages, and the plan illustration); `scripts/audit-color-system.ts` lists them explicitly and rejects any new raw palette or black/white utility, ink-token fill, or colour literal elsewhere. Files that mix static artwork with live UI allow only their exact static literals, so the live remainder is still scanned.
- **Remaining — the same cascade-order bug outside status.** `!bg-sidebar-accent` (`components/shared/dashboard-sidebar.tsx`) is the identical failure mode the status migration removed: a custom class in `@layer utilities` setting a colour that a utility then cannot override. Fix by giving the custom class a variant that does not set colour (as `Badge variant="status"` does), not by keeping the `!`.
- **Resolved — marketing `meta-label`.** The colourless `meta-label-plain` variant now backs the marketing eyebrows that set their own tone (`marketing-hero.tsx`, `marketing-feature-row.tsx`, `editorial-page.tsx`); the `meta-label !text-primary` overrides are gone.

## 5. ~~`lib/config` unused getters~~ (resolved — deleted with owner authorization)

- Evidence (2026-12 dead-export scan over app/features/lib/components/hooks/emails + tests/scripts): 16 exports in the untracked `lib/config/` package occur exactly once in the whole tree (definition site only): `getModelCatalogFromConfig` (`ai.ts`); `isAiFeatureEnabled`, `isBillingFeatureEnabled` (`features.ts`); `getCompanyName`, `getPrivacyEmail`, `getSecurityEmail`, `getSiteDomain`, `getSocialLinks`, `getSubprocessors` (`identity.ts`); `getCspOrigins`, `getInngestAppId`, `getInngestBaseUrl`, `getIntegratedAnalytics`, `getIntegrations` (`integrations.ts`); `getConfiguredUsageLimit`, `getTrialDays` (`limits.ts`). The barrel `lib/config/index.ts` is likewise imported nowhere yet (`@/lib/config/limits` etc. are imported directly).
- Disposition: **deleted 2026-12 with explicit owner authorization** (asked directly; owner chose delete over keep-as-WIP/wire). All 16 getters and `lib/config/index.ts` were removed in one pass; lint/typecheck stayed clean and the dead-export scan's untracked-WIP category dropped to zero. If a §0 phase later needs one of these getters, re-add it with its first caller.
- The three schema-parity exports were revisited **2026-12-11 with explicit owner authorization to delete** (asked directly; owner chose delete over keep). `dataExports` was deleted with generated migration `0051_left_microbe` (drop table; made idempotent because the same generation absorbed pre-existing embedding-column drift). The two assistant relations were deleted in the same pass, then **restored the same day on evidence**: `db.query.assistantSessions` relational typing in session-service collapses to `never` without them — they are load-bearing despite zero name references, a deadscan witness-blindness false positive. Scan steady state is now DELETABLE=2 (the relations pair), accepted.
- Shrike's remaining ~188 candidates are dispositioned judgment classes, **owner confirmed keep (2026-12-10)**: `components/ui/**` library-surface exports (intentional design-system API), manual one-off `scripts/**` (invoked by hand, no entry edge), `emails/templates/**` and `tests/support/**` (used via dynamic/tooling paths), the held admin detail components (pending a routing investigation), and documented shrike witness-blindness false positives (type-only and dynamic-import edges; see `SHRIKE-ACCURACY-IMPROVEMENTS.md` findings #9/#10 in the shrike repo). Stop chasing this class; revisit only if shrike fixes its witness gaps or a class member's policy changes.
