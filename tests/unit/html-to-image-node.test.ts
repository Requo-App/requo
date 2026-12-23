import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("Node browser export connection", () => {
  it("maps an unreachable browser service to an unavailable export", async () => {
    vi.stubEnv("REQUO_BROWSER_WS_ENDPOINT", "ws://127.0.0.1:1/");

    const { renderHtmlPageElementToPng } = await import(
      "@/lib/pdf/html-to-image"
    );

    await expect(
      renderHtmlPageElementToPng({
        url: "http://127.0.0.1:1/print",
        selector: "[data-export-document]",
      }),
    ).rejects.toMatchObject({ code: "EXPORT_UNAVAILABLE" });
  });
});
