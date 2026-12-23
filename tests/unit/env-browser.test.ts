import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("browser export endpoint configuration", () => {
  it("is unset by default", async () => {
    vi.stubEnv("REQUO_BROWSER_WS_ENDPOINT", "");

    const { getBrowserWsEndpoint } = await import("@/lib/env");

    expect(getBrowserWsEndpoint()).toBeNull();
  });

  it("accepts a trimmed WebSocket endpoint", async () => {
    vi.stubEnv("REQUO_BROWSER_WS_ENDPOINT", " ws://browser:3000/ ");

    const { getBrowserWsEndpoint } = await import("@/lib/env");

    expect(getBrowserWsEndpoint()).toBe("ws://browser:3000/");
  });

  it("rejects non-WebSocket endpoints", async () => {
    vi.stubEnv("REQUO_BROWSER_WS_ENDPOINT", "https://browser.example.com");

    await expect(import("@/lib/env")).rejects.toThrow(
      /REQUO_BROWSER_WS_ENDPOINT must be a ws:\/\/ or wss:\/\/ URL/,
    );
  });
});
