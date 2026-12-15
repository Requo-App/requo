import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import doShardedTagCache from "@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache";

// Production cache wiring (see docs/superpowers/specs/2026-12-15-proper-opennext-worker-design.md).
//
// Incremental cache: Workers Static Assets (read-only). This app has no
// time-based ISR and prerendered content only changes via deploys, while
// dashboard/public-inquiry routes are dynamic. A KV incremental cache was
// tried first, but every deploy's populateCache rewrites all entries and
// burns the free-tier KV write quota (1000/day), which then fails deploys.
// Static Assets has no write quota: populate is part of the asset upload.
// Trade-off: on-demand revalidation cannot refresh prerendered entries at
// runtime; they update on the next deploy. Tag cache (DO) and queue (DO)
// are unchanged. Cache interception is enabled (requires PPR off, which
// Workers builds already set via NEXT_PPREFETCH_OFF=1).
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  queue: doQueue,
  tagCache: doShardedTagCache({ baseShardSize: 12 }),
  enableCacheInterception: true,
});
