/**
 * Catalog drift diff — pure comparison between the catalog identifier list
 * and a supplied live list. No network here (the test suite blocks
 * non-local HTTP), so the live listing is verified by running the script.
 *
 * Provider prefixes are supplied by the caller (derived from configuration).
 * The built-in fallback keeps standalone tests simple.
 */

export type DriftDiff = {
  /** Catalog identifiers no provider serves anymore — CI must fail on these. */
  missing: string[];
  /** Live identifiers Requo does not name — informational only. */
  unlisted: string[];
};

/** Default prefixes for callers without access to resolved configuration. */
const DEFAULT_REGISTRY_PREFIXES = new Set([
  "google",
  "groq",
  "cloudflare",
  "nvidia",
  "openrouter",
  "custom",
]);

function bareId(modelId: string, prefixes: Set<string>): string {
  const idx = modelId.indexOf(":");
  if (idx < 0) return modelId;

  const prefix = modelId.slice(0, idx);
  return prefixes.has(prefix) ? modelId.slice(idx + 1) : modelId;
}

/**
 * Diff catalog IDs against live IDs.
 *
 * `liveIds` are bare provider model names (as returned by `models`
 * endpoints), optionally prefixed — both shapes are accepted. Comparison is
 * per-provider. `prefixes` should be the configured provider ids so custom
 * prefixes are not stripped incorrectly.
 */
export function diffCatalogAgainstLive(
  catalogIds: string[],
  liveIds: string[],
  prefixes: string[] = [...DEFAULT_REGISTRY_PREFIXES],
): DriftDiff {
  const configured = new Set(prefixes);
  const liveBare = new Set(liveIds.map((id) => bareId(id, configured).toLowerCase()));
  const liveFull = new Set(liveIds.map((id) => id.toLowerCase()));

  const missing: string[] = [];
  for (const catalogId of catalogIds) {
    const bare = bareId(catalogId, configured).toLowerCase();
    if (!liveBare.has(bare) && !liveFull.has(catalogId.toLowerCase())) {
      missing.push(catalogId);
    }
  }

  const catalogBare = new Set(
    catalogIds.map((id) => bareId(id, configured).toLowerCase()),
  );
  const unlisted = liveIds.filter(
    (id) => !catalogBare.has(bareId(id, configured).toLowerCase()),
  );

  return { missing, unlisted };
}

/** Group catalog registry IDs by provider name for per-provider listing. */
