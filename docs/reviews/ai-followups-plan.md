# AI follow-ups plan

Findings from the December 2026 end-to-end owner/customer test
(round two), scoped to the AI surfaces only. Non-AI findings from
the same pass were fixed directly in the stacked PRs that
accompany this plan; this document covers what was deliberately
**not** implemented, with evidence, phased steps, and acceptance
criteria. See also [AI features review](ai-features-review.md)
for the architecture-level review this builds on.

## Evidence from the test pass

| Observation | Evidence |
| --- | --- |
| Quote AI draft took ~49s end to end | `ai.invocation` log: `latencyMs: 48869` for `quote_draft` after primary model 503 ("high demand", retryable) and fallback timeout; succeeded on `gemini-3.1-flash-lite`. UI showed only "Generating..." for most of it. |
| Assistant first turn failed silently | Primary 503, fallback timeout; conversation settled on the unanswered user message with no error or retry (fixed for the client-visible case by the retry-surface change in the accompanying stack — server-side failure persistence is still open, below). |
| No latency timer / cancel on quote AI | Assistant chat shows elapsed "Typing 25.1s"; the quote editor's Generate button has no elapsed time and no cancel. |
| Missing-details questions dead-end | AI draft produced genuinely useful clarification questions (unit age, last cleaning, site photos) plus a suggested reply, but there is no in-app channel to ask them: the owner must copy the text into an external email, and answers never return to the inquiry. |
| Auto-draft queue fails silently without Inngest | `[inquiry.qualified] Failed to queue AI draft quote. ECONNREFUSED 127.0.0.1:8288` (Inngest dev server absent in the self-host preview). Nothing in product UI (Settings/Admin health) tells the owner drafts are queued to a dead endpoint. |
| Public agent pricing depends on free-text instructions | The chat agent quoted prices only because the owner hand-typed them into Business instructions; the structured Quote Library package (₱1,500) was not consulted. Without instructions it deflects ("no standard price list"). |
| Slow first-token on public chat | Walk-in price question: ~25s "Typing" before the reply streamed, same fallback-chain timeouts. |
| What works well (keep) | AI draft correctly split two units, matched library pricing (₱1,500 × 2), drafted sensible descriptions, and flagged the unpriced diagnostic for owner review instead of inventing a price. Assistant answers data questions accurately with tool-result cards. |

## Goals

1. Drafts feel interactive: progress, cancellation, and a hard latency budget.
2. Clarification questions complete the loop inside Requo.
3. The public agent answers pricing from structured business data, not prose instructions.
4. Background AI work failure is visible to the owner/operator, never silent.
5. Latency and failure rates are measured per model/task against a budget.

Non-goals: new AI features, model/provider swaps, changes to the
4-tool Agent surface or Assistant tool set, pricing-model changes.

## Phase 1 — Latency budget and generation UX (quick wins)

- Per-attempt timeouts in the fallback chain: cap each model
  attempt (e.g. 12–15s for interactive drafts) so two slow
  attempts cannot consume ~50s before the working model starts.
  Keep total budget ~30s for interactive paths; background paths
  may keep longer budgets.
- Prefer the last-known-good model per task (circuit-breaker
  memory already exists in `lib/ai/fallback-model-bookkeeping.ts`):
  skip models in cooldown instead of re-probing a 503ing endpoint
  on every request.
- Quote editor Generate button: elapsed timer (mirroring the
  assistant's "Typing Ns"), Cancel that aborts the request, and
  after ~20s show "Still working — you can fill items in
  manually meanwhile" without discarding the in-flight draft.
- Acceptance: cold draft completes (or fails with a clear,
  retryable error) within budget in a seeded-workspace drill;
  cancel actually aborts the server stream (verify no completion
  log / no draft applied after cancel).

## Phase 2 — Ask-customer loop for missing details

- From the inline AI review panel, one click sends the missing
  details as a quote/inquiry message (reuse the discussion
  thread created on send, or a pre-send inquiry email) without
  copy-paste into an external mail app.
- Customer answers land on the inquiry thread/activity; the AI
  draft can then be regenerated with answers folded in
  (preserve owner edits — never overwrite confirmed items).
- Mark asked questions as asked (persisted), so re-drafting does
  not re-ask answered items.
- Acceptance: owner asks from the editor; customer answers on
  the public page; answers appear on the inquiry and a
  regenerated draft reflects them; owner-set prices survive
  regeneration.

## Phase 3 — Agent pricing from structured data

- Inject the business's Quote Library packages/blocks (name,
  description, price, currency) into the public agent's context
  via its existing tools (extend `get_services`-style read tools
  rather than prompt stuffing), so price answers come from
  structured pricing with citations to the entry used.
- Business instructions remain for tone/coverage/policy prose,
  not price lists.
- Guardrails: only quote prices for entries the business marked
  public quotable; never invent prices (decline to quote numbers
  not in library/context, offer inquiry capture instead — current
  deflection behavior is correct when context is empty).
- Acceptance: with instructions emptied, walk-in price question
  answered from library data; with library emptied, agent
  deflects exactly as today.

## Phase 4 — Background job health surfacing

- Admin/Settings health: probe the configured job queue
  (Inngest dev server reachability for `INNGEST_DEV=1`, signing
  key + endpoint for Inngest Cloud) and warn with remediation
  ("Start the Inngest dev server or configure Inngest Cloud")
  instead of failing only in server logs.
- `[inquiry.qualified]` queue failures: surface a dismissible
  notice on the inquiry ("Automatic draft unavailable — queue
  unreachable") rather than silence; keep manual Generate as the
  fallback path it already is.
- Acceptance: kill the dev endpoint in a self-host drill →
  health check warns and the inquiry shows the notice; restore
  endpoint → warning clears.

## Phase 5 — Measurement

- Per-task latency/failure dashboards from existing
  `ai.invocation` logs: p50/p95 draft latency, fallback-attempt
  counts, timeout rate per model.
- Budget alert: p95 interactive draft latency > 20s over 1h.
- A seeded eval: fixed inquiry fixtures (print, contractor,
  generic) asserting draft structure (items split per unit,
  library prices matched, unpriced items flagged, missing
  details asked) so model swaps can't silently degrade quality.

## Sequencing notes

Phases 1 and 4 are independent and small; phase 2 depends on
the discussion/email plumbing that already exists; phase 3
depends on the agent tool expansion staying within the
4-tool constraint (extend existing read tools, don't add new
model-callable surfaces without review); phase 5 can run
continuously once 1 lands.
