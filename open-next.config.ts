import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import kvIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import doShardedTagCache from "@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache";

// Production cache wiring (see docs/superpowers/specs/2026-12-15-proper-opennext-worker-design.md):
// KV incremental cache, Durable Object queue for time-based revalidation, and
// a DO-sharded tag cache for the app's on-demand revalidateTag/revalidatePath
// calls. R2 would be the first choice for the incremental cache but account
// activation requires a billing card; KV is the no-payment free-tier option.
export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  queue: doQueue,
  tagCache: doShardedTagCache({ baseShardSize: 12 }),
});
