/**
 * Minimal caching brotli reverse proxy for the Next.js production server.
 *
 * Why: `next start` serves gzip only. Brotli is 54-68% smaller than gzip
 * on this app's oversized SSR HTML (measured 2026-12-10, WSL cold build:
 * /, /pricing, /login combined 779,652B gzip -> 285,952B brotli), but
 * per-request compression costs ~55ms/page. This proxy compresses once
 * per URL+country and serves cached brotli bytes afterwards.
 *
 * Measured scope (same day): only publicly-cacheable HTML is compressed
 * and cached (`/` and `/pricing`). `/pricing` carries an explicit
 * `public, s-maxage=60` policy in `next.config.ts` (its only per-request
 * variance is the geo display currency; Next does not emit geo `Vary`
 * values on this route, verified live). This proxy forwards the configured
 * geo country header (`cf-ipcountry` by default, `GEO_COUNTRY_HEADER` to
 * override) to the origin
 * and keys its cache by normalized country, so each country's display
 * currency is cached separately for up to 60s (display-only; checkout
 * recalculates from the visitor IP).
 * `/login` stays
 * bypassed: it has an explicit `private, no-store` policy (session-reading
 * redirect guard) that must not be weakened here.
 *
 * Safety (all required — the test proxy had none):
 * - Bypass (never cached, never brotli'd): requests with Cookie or
 *   Authorization; non-GET; responses with Cache-Control containing
 *   `private` or `no-store`, or Set-Cookie; already-encoded responses
 *   from origin pass through untouched (their gzip stays).
 * - Only compressible content types, only `Accept-Encoding: br` clients.
 * - Bounded: max 256 entries, max 64MB total, TTL 60s (deploy-safe:
 *   HTML is revalidated within a minute; static assets carry their own
 *   long Cache-Control from Next and are unaffected by the short TTL
 *   because they are also keyed by URL+country — a deploy changes hashed
 *   asset URLs, and HTML pages are re-fetched at TTL expiry).
 * - Origin is forced to identity for cacheable fits so we compress once.
 *
 * Run (self-host): `npm run build`, then `npm run start:app` (origin,
 * default :3000) and `npm run start:proxy` (env: PORT=3101,
 * ORIGIN=http://127.0.0.1:3000). Expose the proxy port, not the origin.
 * In production, prefer terminating brotli at the CDN/reverse proxy and
 * keep this as the self-host fallback. Termination decision and
 * measured numbers: docs/setup/deployment.md, "Response Compression
 * (Brotli)". In hosted deployments the edge terminates compression — do not run
 * this proxy there.
 */
import { createServer } from "node:http";
import { brotliCompress, constants as zlibConstants } from "node:zlib";

import { resolveGeoCountryHeader } from "../lib/billing/geo-header.mjs";

const PORT = Number(process.env.PORT ?? 3101);
const ORIGIN = process.env.ORIGIN ?? "http://127.0.0.1:3100";
const MAX_ENTRIES = 256;
const MAX_TOTAL_BYTES = 64 * 1024 * 1024;
const TTL_MS = 60_000;
const COMPRESSIBLE = [
  "text/html",
  "text/css",
  "text/javascript",
  "application/javascript",
  "application/json",
  "application/xml",
  "image/svg+xml",
];

function normalizedCountry(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  return /^[A-Z]{2}$/.test(trimmed) ? trimmed : "";
}

function readGeoHeader(headers, headerName) {
  if (!headers) return undefined;
  return headers[headerName] ?? headers[headerName.toLowerCase()];
}

export function geoCountry(headers, headerName = resolveGeoCountryHeader()) {
  return normalizedCountry(readGeoHeader(headers, headerName));
}

export function forwardedGeoHeaders(headers, headerName = resolveGeoCountryHeader()) {
  const country = geoCountry(headers, headerName);
  return country ? { [headerName]: country } : {};
}

export function brotliCacheKey(path, headers, headerName = resolveGeoCountryHeader()) {
  return `${geoCountry(headers, headerName)}\n${path}`;
}

function geoVaryHeader() {
  return `Accept-Encoding, ${resolveGeoCountryHeader()}`;
}

export function isCacheableRequest(req) {
  if (req.method !== "GET") return false;
  if (req.headers.cookie || req.headers.authorization) return false;
  const accept = String(req.headers["accept-encoding"] ?? "");
  return /(?:^|,)\s*br(?:\s*;[^,]*)?(?:,|$)/.test(accept);
}

export function isCacheableResponse(headers) {
  const cacheControl = String(headers["cache-control"] ?? "").toLowerCase();
  if (cacheControl.includes("private") || cacheControl.includes("no-store")) {
    return false;
  }
  if (headers["set-cookie"]) return false;
  const contentType = String(headers["content-type"] ?? "").toLowerCase();
  return COMPRESSIBLE.some((type) => contentType.includes(type));
}

export function createCache({ maxEntries = MAX_ENTRIES, maxBytes = MAX_TOTAL_BYTES, ttlMs = TTL_MS } = {}) {
  const store = new Map();
  let totalBytes = 0;
  return {
    get(key, now = Date.now()) {
      const hit = store.get(key);
      if (!hit) return null;
      if (now - hit.storedAt > ttlMs) {
        store.delete(key);
        totalBytes -= hit.body.length;
        return null;
      }
      return hit;
    },
    set(key, entry, now = Date.now()) {
      const previous = store.get(key);
      if (previous) totalBytes -= previous.body.length;
      store.set(key, { ...entry, storedAt: now });
      totalBytes += entry.body.length;
      while (store.size > maxEntries || totalBytes > maxBytes) {
        const oldest = store.keys().next().value;
        if (oldest === undefined) break;
        totalBytes -= store.get(oldest).body.length;
        store.delete(oldest);
      }
    },
    stats() {
      return { entries: store.size, bytes: totalBytes };
    },
  };
}

export function compressBrotli(buffer) {
  return new Promise((resolve, reject) => {
    brotliCompress(
      buffer,
      { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 5 } },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
  });
}

export function createBrotliProxy(cache = createCache(), origin = ORIGIN) {
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", origin);
    try {
      if (isCacheableRequest(req)) {
        const cachePath = url.pathname + url.search;
        const key = brotliCacheKey(cachePath, req.headers);
        const hit = cache.get(key);
        if (hit) {
          res.writeHead(200, {
            "content-type": hit.contentType,
            "content-encoding": "br",
            "content-length": hit.body.length,
            "vary": geoVaryHeader(),
            "x-brotli-cache": "hit",
          });
          res.end(hit.body);
          return;
        }
        const originRes = await fetch(`${origin}${cachePath}`, {
          headers: {
            "accept-encoding": "identity",
            ...forwardedGeoHeaders(req.headers),
          },
        });
        const headers = Object.fromEntries(originRes.headers.entries());
        const body = Buffer.from(await originRes.arrayBuffer());
        if (originRes.ok && isCacheableResponse(headers)) {
          const compressed = await compressBrotli(body);
          cache.set(key, {
            body: compressed,
            contentType: headers["content-type"] ?? "text/html; charset=utf-8",
          });
          res.writeHead(200, {
            "content-type": headers["content-type"] ?? "text/html; charset=utf-8",
            "content-encoding": "br",
            "content-length": compressed.length,
            "vary": geoVaryHeader(),
            "x-brotli-cache": "miss",
          });
          res.end(compressed);
          return;
        }
        res.writeHead(originRes.status, {
          "content-type": headers["content-type"] ?? "application/octet-stream",
          "x-brotli-cache": "bypass",
        });
        res.end(body);
        return;
      }
      // Passthrough (non-br clients, auth, non-GET): stream unchanged,
      // but keep credentials and geo country so the origin renders the
      // same response it would have served directly.
      const passthroughHeaders = {
        "accept-encoding": req.headers["accept-encoding"] ?? "identity",
        ...forwardedGeoHeaders(req.headers),
      };
      if (req.headers.cookie) passthroughHeaders.cookie = req.headers.cookie;
      if (req.headers.authorization) {
        passthroughHeaders.authorization = req.headers.authorization;
      }
      const originRes = await fetch(`${origin}${url.pathname}${url.search}`, {
        method: req.method,
        headers: passthroughHeaders,
      });
      const headers = Object.fromEntries(originRes.headers.entries());
      delete headers["content-length"];
      res.writeHead(originRes.status, headers);
      res.end(Buffer.from(await originRes.arrayBuffer()));
    } catch (error) {
      res.writeHead(502, { "content-type": "text/plain" });
      res.end("brotli-proxy: origin error");
      console.error(error);
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  createBrotliProxy().listen(PORT, () => {
    console.log(`brotli-proxy :${PORT} -> ${ORIGIN}`);
  });
}
