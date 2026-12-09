# Configuring AI

Requo routes model calls using a catalog of model metadata (quality, context
window, tool capability, quotas, cost) and an explicit fallback order per work
type. A bare model name is not enough for routing and quota enforcement, so
configuration comes in two modes.

## Simple mode (`AI_CUSTOM_*`)

The recommended path for a single provider. It is unchanged from earlier
releases:

```env
AI_CUSTOM_BASE_URL=https://api.openai.com/v1
AI_CUSTOM_API_KEY=...
AI_CUSTOM_MODEL=gpt-4.1-mini
AI_CUSTOM_TOOLS=true
AI_CUSTOM_QUALITY=9
AI_CUSTOM_CONTEXT_WINDOW=131072
AI_CUSTOM_MAX_OUTPUT_TOKENS=8192
AI_CUSTOM_COST_INPUT=40
AI_CUSTOM_COST_OUTPUT=160
AI_RPM_CUSTOM=60
```

Only self-hosted deployments register this provider. The model is prepended to
every chat/completion routing profile and participates in capacity-aware
fallback exactly like a built-in model. Existing `AI_RPM_*`, `AI_RPD_*`,
`AI_TPM_*`, and `AI_TPD_*` overrides still win over configured quotas.

## Full catalog mode

Set any of these to replace built-ins:

```env
REQUO_AI_CONFIG_FILE=/etc/requo/ai.catalog.json
# or, for small catalogs:
AI_MODEL_CATALOG='[...]'
AI_ROUTING_PROFILES='{...}'
AI_PROVIDERS='[...]'
```

A full catalog replaces models and routing. `AI_CUSTOM_*` is ignored unless
`AI_INCLUDE_LEGACY_CUSTOM=true`. Built-in model IDs are not routed. Cloud
rejects arbitrary `openai-compatible` providers; self-hosted allows them.

Provider entries reference their key by name, never inline:

```jsonc
{
  "id": "local",
  "kind": "openai-compatible",
  "baseUrl": "http://127.0.0.1:11434/v1",
  "apiKeyEnv": null
}
```

- `id`: lowercase `^[a-z][a-z0-9-]*$`, unique.
- `kind`: `openai-compatible`, `google`, `groq`, `openrouter`, or `cloudflare`.
- `baseUrl`: http(s) only, no embedded credentials. Private addresses are
  allowed for Ollama/vLLM.
- `apiKeyEnv`: `^[A-Z][A-Z0-9_]*$` or `null` for unauthenticated endpoints.

`modelId` values are `provider:model`; the prefix must match a configured
provider. Routing profiles keep `needsTools`, `minQuality`, `order`,
`excludedProviders` and `reasoning`. Every ordered ID must exist, satisfy the
capability and quality filters, and not belong to an excluded provider.

Embeddings are configured separately:

```jsonc
"embeddings": {
  "providerId": "openai",
  "model": "text-embedding-3-small",
  "dimensions": 1536,
  "cacheTtlSeconds": 86400,
  "maxAttemptsWrite": 3,
  "maxAttemptsRead": 1
}
```

Changing the embedding model/dimensions requires a backfill. Embeddings store
their model and dimensions in additive columns; retrieval skips vectors that
do not match the current configuration and falls back to lexical until they
are re-embedded. Run the backfill after changing the embedding config:

```bash
npm run db:backfill-embeddings
```

Old vectors are only overwritten after a new one is generated, so the job is
safe to re-run. `extract.modelIds`
lists models the importer may use; with no capable model, AI-assisted extraction
is disabled and deterministic extractors continue to work. The importer
uses capability-aware adapters: the Gemini adapter accepts native PDFs, while
OpenAI-compatible adapters convert PDFs to text locally (`unpdf`) instead of
sending bytes they cannot read. If no adapter can consume the document, the
importer reports a clear message and deterministic extraction still works. Set
`REQUO_IMPORTER_EXTRACTION_ENABLED=false` to disable it explicitly.

## Drift check

```bash
npm run check:models          # offline structural validation (CI)
npm run check:models:live     # query configured providers with credentials
npm run check:models:probe    # opt-in live tool probe (spends quota)
```

The offline check validates the loaded catalog, cross-references, and routing
constraints without network access. Custom/private endpoints are never queried
by default, and unlisted live models are informational.

## Admin UI and health

Admin AI pages and health checks list configured provider IDs and model counts,
not vendor marketing names. A provider without credentials is reported as not
configured rather than failing the app.
