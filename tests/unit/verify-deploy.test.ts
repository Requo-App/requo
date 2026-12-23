import { describe, expect, it, vi } from "vitest";

import { verifyDeployment } from "../../scripts/verify-deploy.mjs";

type FetchImpl = (input: string | URL | Request) => Promise<Response>;

function fetchByUrl(handlers: Record<string, Response>) {
  return vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    return handlers[url] ?? new Response("missing", { status: 404 });
  }) as unknown as FetchImpl & ReturnType<typeof vi.fn>;
}

function okHealth(headers: Record<string, string> = {}) {
  return new Response(JSON.stringify({ status: "ok" }), {
    status: 200,
    headers: {
      "cache-control": "no-store",
      "content-type": "application/json",
      ...headers,
    },
  });
}

function okPage() {
  return new Response("<!DOCTYPE html><html lang=\"en\"><body>Requo</body></html>", {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

const silentLogger = { log: () => {}, warn: () => {} };

describe("verifyDeployment", () => {
  it("checks /api/health and one public page", async () => {
    const fetchImpl = fetchByUrl({
      "https://example.test/api/health": okHealth(),
      "https://example.test/": okPage(),
    });

    const result = await verifyDeployment({
      baseUrl: "https://example.test/",
      attempts: 1,
      retryDelayMs: 0,
      fetchImpl,
      logger: silentLogger,
    });

    expect(result).toEqual({
      healthUrl: "https://example.test/api/health",
      pageUrl: "https://example.test/",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("rejects health payloads that leak extra details", async () => {
    const fetchImpl = fetchByUrl({
      "https://example.test/api/health": new Response(
        JSON.stringify({ status: "ok", deployment: "prod" }),
        {
          status: 200,
          headers: {
            "cache-control": "no-store",
            "content-type": "application/json",
          },
        },
      ),
      "https://example.test/": okPage(),
    });

    await expect(
      verifyDeployment({
        baseUrl: "https://example.test",
        attempts: 1,
        retryDelayMs: 0,
        fetchImpl,
        logger: silentLogger,
      }),
    ).rejects.toThrow(/unexpected payload/);
  });

  it("rejects uncached health responses", async () => {
    const fetchImpl = fetchByUrl({
      "https://example.test/api/health": okHealth({ "cache-control": "public" }),
      "https://example.test/": okPage(),
    });

    await expect(
      verifyDeployment({
        baseUrl: "https://example.test",
        attempts: 1,
        retryDelayMs: 0,
        fetchImpl,
        logger: silentLogger,
      }),
    ).rejects.toThrow(/Cache-Control: no-store/);
  });

  it("retries until the new deployment responds", async () => {
    let healthAttempts = 0;
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url === "https://example.test/api/health") {
        healthAttempts += 1;
        return healthAttempts === 1 ? new Response("starting", { status: 503 }) : okHealth();
      }
      return url === "https://example.test/" ? okPage() : new Response("missing", { status: 404 });
    }) as unknown as FetchImpl & ReturnType<typeof vi.fn>;

    const result = await verifyDeployment({
      baseUrl: "https://example.test",
      attempts: 2,
      retryDelayMs: 0,
      fetchImpl,
      logger: silentLogger,
    });

    expect(result.healthUrl).toBe("https://example.test/api/health");
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });
});
