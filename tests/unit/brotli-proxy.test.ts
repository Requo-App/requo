import { afterEach, describe, expect, it, vi } from "vitest";

import { createServer, request, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { brotliDecompress } from "node:zlib";
import { promisify } from "node:util";

import {
  brotliCacheKey,
  compressBrotli,
  createBrotliProxy,
  createCache,
  forwardedGeoHeaders,
  geoCountry,
  isCacheableRequest,
  isCacheableResponse,
} from "../../scripts/brotli-proxy.mjs";

const decompressBrotli = promisify(brotliDecompress);

afterEach(() => {
  vi.unstubAllEnvs();
});

const req = (overrides: Record<string, unknown> = {}) =>
  ({
    method: "GET",
    headers: { "accept-encoding": "gzip, br", ...overrides },
  }) as never;

function requestRaw(
  port: number,
  path: string,
  headers: Record<string, string>,
): Promise<{ status: number | undefined; headers: IncomingHttpHeaders; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const clientRequest = request({ host: "127.0.0.1", port, path, headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () =>
        resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }),
      );
    });
    clientRequest.on("error", reject);
    clientRequest.end();
  });
}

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

  it("normalizes geo country and builds per-country cache keys", () => {
    expect(geoCountry({ "cf-ipcountry": "gb" })).toBe("GB");
    expect(geoCountry({ "cf-ipcountry": "de" })).toBe("DE");
    expect(geoCountry({ "cf-ipcountry": "DE" })).toBe("DE");
    expect(geoCountry({ "cf-ipcountry": ["fr"] })).toBe("FR");
    expect(geoCountry({ "cf-ipcountry": "USA" })).toBe("");
    expect(geoCountry({})).toBe("");
    expect(forwardedGeoHeaders({ "cf-ipcountry": " gb " })).toEqual({
      "cf-ipcountry": "GB",
    });
    expect(forwardedGeoHeaders({ "cf-ipcountry": "de" })).toEqual({
      "cf-ipcountry": "DE",
    });
    expect(forwardedGeoHeaders({})).toEqual({});
    expect(brotliCacheKey("/pricing", { "cf-ipcountry": "GB" })).not.toBe(
      brotliCacheKey("/pricing", { "cf-ipcountry": "US" }),
    );
    expect(brotliCacheKey("/pricing", { "cf-ipcountry": "gb" })).toBe(
      brotliCacheKey("/pricing", { "cf-ipcountry": "GB" }),
    );
  });

  it("reads and forwards a configured geo header", () => {
    expect(geoCountry({ "x-trusted-country": "gb" }, "x-trusted-country")).toBe("GB");
    expect(geoCountry({ "cf-ipcountry": "PH" }, "x-trusted-country")).toBe("");
    expect(
      forwardedGeoHeaders({ "x-trusted-country": " de " }, "x-trusted-country"),
    ).toEqual({ "x-trusted-country": "DE" });
    expect(
      brotliCacheKey("/pricing", { "x-trusted-country": "GB" }, "x-trusted-country"),
    ).toBe("GB\n/pricing");
  });

  it("honors GEO_COUNTRY_HEADER in the proxy", async () => {
    vi.stubEnv("GEO_COUNTRY_HEADER", "x-trusted-country");
    const origin = createServer((originReq, res) => {
      res.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "public, s-maxage=60",
      });
      res.end(
        `<html>price:${originReq.headers["x-trusted-country"] ?? "NONE"}:${"p".repeat(2000)}</html>`,
      );
    });
    await new Promise<void>((resolve) => origin.listen(0, "127.0.0.1", resolve));
    const originPort = (origin.address() as AddressInfo).port;
    const proxy = createBrotliProxy(createCache(), `http://127.0.0.1:${originPort}`);
    await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
    const proxyPort = (proxy.address() as AddressInfo).port;
    try {
      const response = await requestRaw(proxyPort, "/pricing", {
        "accept-encoding": "br",
        "x-trusted-country": "GB",
        "cf-ipcountry": "PH",
      });
      expect(response.status).toBe(200);
      expect(response.headers.vary).toBe("Accept-Encoding, x-trusted-country");
      expect((await decompressBrotli(response.body)).toString()).toContain("price:GB:");
    } finally {
      proxy.close();
      origin.close();
    }
  });

  it("forwards geo country to the origin and caches per country", async () => {
    const origin = createServer((originReq, res) => {
      const country =
        originReq.headers["cf-ipcountry"] ?? "NONE";
      res.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "public, s-maxage=60",
      });
      res.end(`<html>price:${country}:${"p".repeat(2000)}</html>`);
    });
    await new Promise<void>((resolve) => origin.listen(0, "127.0.0.1", resolve));
    const originPort = (origin.address() as AddressInfo).port;
    const proxy = createBrotliProxy(createCache(), `http://127.0.0.1:${originPort}`);
    await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
    const proxyPort = (proxy.address() as AddressInfo).port;
    try {
      const gb = await requestRaw(proxyPort, "/pricing", {
        "accept-encoding": "br",
        "cf-ipcountry": "GB",
      });
      expect(gb.status).toBe(200);
      expect(gb.headers["x-brotli-cache"]).toBe("miss");
      expect((await decompressBrotli(gb.body)).toString()).toContain("price:GB:");
      const gbWarm = await requestRaw(proxyPort, "/pricing", {
        "accept-encoding": "br",
        "cf-ipcountry": "GB",
      });
      expect(gbWarm.headers["x-brotli-cache"]).toBe("hit");
      const us = await requestRaw(proxyPort, "/pricing", {
        "accept-encoding": "br",
        "cf-ipcountry": "US",
      });
      expect(us.headers["x-brotli-cache"]).toBe("miss");
      expect((await decompressBrotli(us.body)).toString()).toContain("price:US:");
    } finally {
      proxy.close();
      origin.close();
    }
  });
});
