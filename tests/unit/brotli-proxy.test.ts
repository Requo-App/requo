import { describe, expect, it } from "vite-plus/test";

import { brotliDecompress } from "node:zlib";
import { promisify } from "node:util";

import {
  compressBrotli,
  createCache,
  isCacheableRequest,
  isCacheableResponse,
} from "../../scripts/brotli-proxy.mjs";

const decompressBrotli = promisify(brotliDecompress);

const req = (overrides: Record<string, unknown> = {}) =>
  ({
    method: "GET",
    headers: { "accept-encoding": "gzip, br", ...overrides },
  }) as never;

describe("brotli proxy guards", () => {
  it("accepts only GET + br without credentials", () => {
    expect(isCacheableRequest(req())).toBe(true);
    expect(isCacheableRequest(req({ "accept-encoding": "gzip" }))).toBe(false);
    expect(isCacheableRequest(req({ cookie: "session=x" }))).toBe(false);
    expect(isCacheableRequest(req({ authorization: "Bearer x" }))).toBe(false);
    expect(
      isCacheableRequest({ method: "POST", headers: { "accept-encoding": "br" } } as never),
    ).toBe(false);
    expect(isCacheableRequest(req({ "accept-encoding": "br;q=0" }))).toBe(true);
    expect(isCacheableRequest(req({ "accept-encoding": "xbrotli" }))).toBe(false);
  });

  it("never caches private/no-store/Set-Cookie or non-compressible responses", () => {
    expect(isCacheableResponse({ "content-type": "text/html" })).toBe(true);
    expect(
      isCacheableResponse({
        "content-type": "text/html",
        "cache-control": "private, no-store, max-age=0",
      }),
    ).toBe(false);
    expect(
      isCacheableResponse({
        "content-type": "text/html",
        "cache-control": "no-store",
      }),
    ).toBe(false);
    expect(
      isCacheableResponse({
        "content-type": "text/html",
        "set-cookie": "session=abc",
      }),
    ).toBe(false);
    expect(isCacheableResponse({ "content-type": "image/png" })).toBe(false);
    expect(
      isCacheableResponse({ "content-type": "application/json; charset=utf-8" }),
    ).toBe(true);
  });

  it("compressBrotli round-trips through brotliDecompress", async () => {
    const original = Buffer.from("hello brotli ".repeat(200));
    const compressed = await compressBrotli(original);
    expect(compressed.length).toBeLessThan(original.length);
    expect(await decompressBrotli(compressed)).toEqual(original);
  });

  it("cache expires by TTL, evicts by count and by bytes", () => {
    const cache = createCache({ maxEntries: 2, maxBytes: 10, ttlMs: 1000 });
    cache.set("a", { body: Buffer.alloc(4), contentType: "text/html" }, 0);
    cache.set("b", { body: Buffer.alloc(4), contentType: "text/html" }, 1);
    expect(cache.get("a", 500)?.body.length).toBe(4);
    expect(cache.get("a", 1001)).toBeNull();
    cache.set("c", { body: Buffer.alloc(4), contentType: "text/html" }, 1002);
    cache.set("d", { body: Buffer.alloc(4), contentType: "text/html" }, 1003);
    expect(cache.stats().entries).toBeLessThanOrEqual(2);
    cache.set("big", { body: Buffer.alloc(9), contentType: "text/html" }, 1004);
    expect(cache.stats().bytes).toBeLessThanOrEqual(10);
  });
});
