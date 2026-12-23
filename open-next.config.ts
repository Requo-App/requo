import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import doShardedTagCache from "@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache";

import { createOpenNextIncrementalCache } from "./lib/cache/opennext-incremental-cache";

type CloudflareConfig = NonNullable<Parameters<typeof defineCloudflareConfig>[0]>;
type IncrementalCacheOption = CloudflareConfig["incrementalCache"];

// Production cache wiring (see docs/superpowers/specs/2026-12-15-proper-opennext-worker-design.md).
//
// Prerendered routes stay on Workers Static Assets (read-only), which has no
// write quota. `"use cache"` entries are stored in the per-data-center Cache
// API instead: free, no card, and invalidated by the existing Durable Object
// tag cache. KV was tried first, but every deploy's populateCache rewrites all
// entries and burns the free-tier KV write quota (1000/day), which then fails
// deploys. R2 is an option only if a card is added later. Cache interception
// is enabled (requires PPR off, which Workers builds already set via
// NEXT_PPREFETCH_OFF=1).
export default defineCloudflareConfig({
  incrementalCache: createOpenNextIncrementalCache({
    openCache: () => caches.open("requo-use-cache"),
    readPrerendered: (key, cacheType) =>
      staticAssetsIncrementalCache.get(key, cacheType),
  }) as unknown as IncrementalCacheOption,
  queue: doQueue,
  tagCache: doShardedTagCache({ baseShardSize: 12 }),
  enableCacheInterception: true,
});
