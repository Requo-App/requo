import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const page = {
    setViewport: vi.fn(),
    setExtraHTTPHeaders: vi.fn(),
    emulateMediaType: vi.fn(),
    emulateMediaFeatures: vi.fn(),
    goto: vi.fn(),
    evaluate: vi.fn(),
    waitForSelector: vi.fn(),
    screenshot: vi.fn(),
    pdf: vi.fn(),
  };
  const browser = {
    newPage: vi.fn(async () => page),
    close: vi.fn(async () => undefined),
  };
  return {
    page,
    browser,
    launch: vi.fn(async () => browser),
    getCloudflareContext: vi.fn(() => ({
      env: { BROWSER: { fetch: vi.fn() } },
    })),
  };
});

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: mocks.getCloudflareContext,
}));
vi.mock("@cloudflare/puppeteer", () => ({
  default: { launch: mocks.launch },
}));

import {
  renderHtmlPageElementToPdf,
  renderHtmlPageElementToPng,
} from "@/lib/pdf/html-to-image-cf";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.page.goto.mockResolvedValue(undefined);
  mocks.page.evaluate.mockResolvedValue(undefined);
  mocks.page.setViewport.mockResolvedValue(undefined);
  mocks.page.setExtraHTTPHeaders.mockResolvedValue(undefined);
  mocks.page.emulateMediaType.mockResolvedValue(undefined);
  mocks.page.emulateMediaFeatures.mockResolvedValue(undefined);
  mocks.page.waitForSelector.mockResolvedValue({
    screenshot: mocks.page.screenshot,
  });
  mocks.page.screenshot.mockResolvedValue(new Uint8Array([1, 2, 3]));
  mocks.page.pdf.mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
  mocks.browser.newPage.mockResolvedValue(mocks.page);
  mocks.browser.close.mockResolvedValue(undefined);
  mocks.launch.mockResolvedValue(mocks.browser);
});

describe("Cloudflare Browser Run export rendering", () => {
  it("renders PNG via element screenshot and closes the browser", async () => {
    const png = await renderHtmlPageElementToPng({
      url: "https://app.test/business/acme/print/quotes/q1?autoprint=0",
      selector: "[data-export-document]",
      cookieHeader: "session=abc",
    });

    expect(png).toEqual(Buffer.from([1, 2, 3]));
    expect(mocks.page.setExtraHTTPHeaders).toHaveBeenCalledWith({
      cookie: "session=abc",
    });
    expect(mocks.page.emulateMediaType).toHaveBeenCalledWith("screen");
    expect(mocks.page.waitForSelector).toHaveBeenCalledWith(
      "[data-export-document]",
      { visible: true },
    );
    expect(mocks.page.screenshot).toHaveBeenCalledWith({ type: "png" });
    expect(mocks.page.pdf).not.toHaveBeenCalled();
    expect(mocks.browser.close).toHaveBeenCalledTimes(1);
  });

  it("renders PDF directly through page.pdf instead of screenshotting", async () => {
    const pdf = await renderHtmlPageElementToPdf({
      url: "https://app.test/business/acme/print/quotes/q1?autoprint=0",
      cookieHeader: "session=abc",
      title: "Q-0001 Website redesign",
    });

    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(Buffer.from(pdf).toString("utf8")).toBe("%PDF");
    expect(mocks.page.emulateMediaType).toHaveBeenCalledWith("print");
    expect(mocks.page.setExtraHTTPHeaders).toHaveBeenCalledWith({
      cookie: "session=abc",
    });
    expect(mocks.page.evaluate).toHaveBeenCalledWith(
      expect.any(Function),
      "Q-0001 Website redesign",
    );
    expect(mocks.page.pdf).toHaveBeenCalledWith(
      expect.objectContaining({
        format: "A4",
        printBackground: true,
        preferCSSPageSize: true,
      }),
    );
    expect(mocks.page.waitForSelector).not.toHaveBeenCalled();
    expect(mocks.page.screenshot).not.toHaveBeenCalled();
    expect(mocks.browser.close).toHaveBeenCalledTimes(1);
  });

  it("closes the browser when rendering fails", async () => {
    mocks.page.goto.mockRejectedValueOnce(new Error("navigation failed"));

    await expect(
      renderHtmlPageElementToPdf({
        url: "https://app.test/business/acme/print/quotes/q1?autoprint=0",
      }),
    ).rejects.toThrow("navigation failed");

    expect(mocks.browser.close).toHaveBeenCalledTimes(1);
  });

  it("reports a missing BROWSER binding clearly", async () => {
    mocks.getCloudflareContext.mockReturnValueOnce({ env: {} } as never);

    await expect(
      renderHtmlPageElementToPng({
        url: "https://app.test/print/q1",
        selector: "[data-export-document]",
      }),
    ).rejects.toThrow(/BROWSER binding is missing/);
    expect(mocks.launch).not.toHaveBeenCalled();
  });
});
