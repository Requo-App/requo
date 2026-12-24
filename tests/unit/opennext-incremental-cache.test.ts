import { describe, expect, it, vi } from "vitest";

import { createOpenNextIncrementalCache } from "@/lib/cache/opennext-incremental-cache";

function createFakeCache() {
  const entries = new Map<string, Response>();

  return {
    entries,
    async match(request: Request) {
      const response = entries.get(request.url);
      return response?.clone();
    },
    async put(request: Request, response: Response) {
      entries.set(request.url, response.clone());
    },
    async delete(request: Request) {
      return entries.delete(request.url);
    },
  };
}

describe("OpenNext incremental cache", () => {
  it("advertises the static-assets cache name so deploy copies prerendered entries", () => {
    const incrementalCache = createOpenNextIncrementalCache({
      openCache: async () => createFakeCache(),
    });

    expect(incrementalCache.name).toBe("cf-static-assets-incremental-cache");
  });

  it("stores and reuses use-cache entries in the Cache API", async () => {
    const cache = createFakeCache();
    let now = 1_000;
    const incrementalCache = createOpenNextIncrementalCache({
      buildId: "build-1",
      now: () => now,
      openCache: async () => cache,
    });

    const value = {
      value: "cached-result",
      tags: ["business:one"],
      timestamp: now,
      expire: 60,
    };

    await incrementalCache.set("use-cache-key", value, "composable");

    now = 2_000;
    const result = await incrementalCache.get("use-cache-key", "composable");

    expect(result).toEqual({
      value,
      lastModified: 1_000,
    });
    expect(cache.entries.size).toBe(1);
  });

  it("returns null and deletes expired use-cache entries", async () => {
    const cache = createFakeCache();
    let now = 1_000;
    const incrementalCache = createOpenNextIncrementalCache({
      buildId: "build-1",
      now: () => now,
      openCache: async () => cache,
    });

    await incrementalCache.set(
      "expired-key",
      { value: "stale", tags: [], timestamp: now, expire: 10 },
      "composable",
    );
    now = 11_000;

    await expect(
      incrementalCache.get("expired-key", "composable"),
    ).resolves.toBeNull();
    expect(cache.entries.size).toBe(0);
  });

  it("reads prerendered entries from static assets and ignores writes there", async () => {
    const cache = createFakeCache();
    const readPrerendered = vi.fn(async () => ({
      value: { html: "<html />" },
      lastModified: 42,
    }));
    const incrementalCache = createOpenNextIncrementalCache({
      buildId: "build-1",
      openCache: async () => cache,
      readPrerendered,
    });

    await incrementalCache.set("page-key", { html: "new" }, "cache");

    await expect(incrementalCache.get("page-key", "cache")).resolves.toEqual({
      value: { html: "<html />" },
      lastModified: 42,
    });
    expect(readPrerendered).toHaveBeenCalledWith("page-key", "cache");
    expect(cache.entries.size).toBe(0);
  });

  it("does not cache use-cache entries that are already expired", async () => {
    const cache = createFakeCache();
    const incrementalCache = createOpenNextIncrementalCache({
      buildId: "build-1",
      now: () => 5_000,
      openCache: async () => cache,
    });

    await incrementalCache.set(
      "old-key",
      { value: "old", tags: [], timestamp: 1_000, expire: 1 },
      "composable",
    );

    expect(cache.entries.size).toBe(0);
  });
});
