/**
 * OpenNext incremental cache for Workers.
 *
 * Prerendered routes stay on the read-only Static Assets cache. `"use cache"`
 * entries are stored in the per-data-center Cache API instead, so they do not
 * consume KV writes or require a paid R2 bucket. The existing Durable Object
 * tag cache remains responsible for invalidating entries after writes.
 */

type CacheStorageLike = {
  match(request: Request): Promise<Response | null | undefined>;
  put(request: Request, response: Response): Promise<void>;
  delete(request: Request): Promise<boolean>;
};

type PrerenderedCacheEntry = {
  value?: unknown;
  lastModified?: number;
};

type StoredComposableEntry = {
  value?: Record<string, unknown>;
  lastModified?: number;
};

type ComposableValue = Record<string, unknown> & {
  timestamp?: unknown;
  expire?: unknown;
};

export type OpenNextIncrementalCacheOptions = {
  openCache: () => Promise<CacheStorageLike>;
  readPrerendered?: (
    key: string,
    cacheType: "cache" | "fetch",
  ) => Promise<PrerenderedCacheEntry | null>;
  buildId?: string;
  now?: () => number;
};

export type OpenNextIncrementalCache = {
  name: string;
  get(
    key: string,
    cacheType?: string,
  ): Promise<{ value?: unknown; lastModified?: number } | null>;
  set(key: string, value: unknown, cacheType?: string): Promise<void>;
  delete(key: string): Promise<void>;
};

// OpenNext populateCache copies prerendered entries into Workers Static
// Assets only when the cache advertises this name. Writes still target the
// Cache API bucket passed via openCache ("requo-use-cache").
const cacheName = "cf-static-assets-incremental-cache";

function isStoredComposableEntry(
  entry: unknown,
): entry is StoredComposableEntry {
  if (!entry || typeof entry !== "object") {
    return false;
  }

  const candidate = entry as StoredComposableEntry;

  return (
    typeof candidate.lastModified === "number" &&
    Boolean(candidate.value) &&
    typeof candidate.value === "object"
  );
}

function isExpired(value: ComposableValue, now: number) {
  const { timestamp, expire } = value;

  if (typeof timestamp !== "number" || typeof expire !== "number") {
    return true;
  }

  if (!Number.isFinite(timestamp) || !Number.isFinite(expire) || expire <= 0) {
    return true;
  }

  return now >= timestamp + expire * 1000;
}

async function buildCacheRequest(key: string, buildId: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  const hash = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

  return new Request(
    `http://requo-cache.local/composable/${encodeURIComponent(buildId)}/${hash}`,
  );
}

export function createOpenNextIncrementalCache(
  options: OpenNextIncrementalCacheOptions,
): OpenNextIncrementalCache {
  const buildId = options.buildId ?? process.env.OPEN_NEXT_BUILD_ID ?? "build";
  const now = options.now ?? Date.now;

  return {
    name: cacheName,

    async get(key, cacheType = "cache") {
      if (cacheType !== "composable") {
        if (!options.readPrerendered) {
          return null;
        }

        return options.readPrerendered(
          key,
          cacheType === "fetch" ? "fetch" : "cache",
        );
      }

      const storage = await options.openCache();
      const request = await buildCacheRequest(key, buildId);
      const response = await storage.match(request);

      if (!response) {
        return null;
      }

      const entry = (await response.json()) as unknown;

      if (!isStoredComposableEntry(entry) || !entry.value) {
        await storage.delete(request);
        return null;
      }

      if (isExpired(entry.value, now())) {
        await storage.delete(request);
        return null;
      }

      return {
        value: entry.value,
        lastModified: entry.lastModified,
      };
    },

    async set(key, value, cacheType = "cache") {
      if (cacheType !== "composable") {
        // Static Assets are populated at deploy time and are read-only at runtime.
        return;
      }

      const entry = value as ComposableValue;
      const timestamp =
        typeof entry.timestamp === "number" && Number.isFinite(entry.timestamp)
          ? entry.timestamp
          : now();
      const expire =
        typeof entry.expire === "number" && Number.isFinite(entry.expire)
          ? entry.expire
          : 0;

      if (expire <= 0) {
        return;
      }

      const remainingMs = timestamp + expire * 1000 - now();

      if (remainingMs <= 0) {
        return;
      }

      const storage = await options.openCache();
      const request = await buildCacheRequest(key, buildId);
      const ttlSeconds = Math.max(1, Math.ceil(remainingMs / 1000));

      await storage.put(
        request,
        new Response(
          JSON.stringify({
            value: entry,
            lastModified: timestamp,
          }),
          {
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": `public, max-age=${ttlSeconds}`,
            },
          },
        ),
      );
    },

    async delete(key) {
      const storage = await options.openCache();
      const request = await buildCacheRequest(key, buildId);
      await storage.delete(request);
    },
  };
}
