import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

export const EXPORT_VIEWPORT = {
  width: 1440,
  height: 2000,
} as const;

export type RenderHtmlPageElementToPngInput = {
  url: string;
  selector: string;
  cookieHeader?: string | null;
};

/**
 * The Browser Run binding on Workers, if one is configured. Mirrors the
 * defensive `getCloudflareContext()` pattern in `lib/db/client.ts`: the
 * getter throws outside a Worker request, so resolve in try/catch and let
 * Node hosts fall back to Playwright.
 */
export function resolveBrowserBinding(): { fetch: typeof fetch } | undefined {
  try {
    const binding = (getCloudflareContext().env as { BROWSER?: unknown })
      .BROWSER;
    if (
      binding &&
      typeof binding === "object" &&
      "fetch" in binding &&
      typeof (binding as { fetch?: unknown }).fetch === "function"
    ) {
      return binding as { fetch: typeof fetch };
    }
  } catch {
    // Not inside a Worker request (build, Node server, script): no binding.
  }

  return undefined;
}

/**
 * Force the light appearance the export assumes: drop the app's `dark`
 * class and pin `color-scheme` regardless of the visitor's OS preference.
 * Duplicated per backend on purpose — Playwright and Puppeteer page APIs
 * differ enough (contexts/locators vs pages/element handles) that a shared
 * adapter would cost more than these six lines.
 */
export async function renderWithCloudflareBrowser(
  binding: { fetch: typeof fetch },
  { url, selector, cookieHeader }: RenderHtmlPageElementToPngInput,
): Promise<Buffer> {
  // Dynamic import only: `@cloudflare/puppeteer` targets workerd (its
  // `launch` takes the Browser Run binding), so it must never be pulled
  // into a Node bundle by static analysis. Types ride along via the
  // inferred module type.
  const puppeteer = (await import("@cloudflare/puppeteer")).default;
  const browser = await puppeteer.launch(binding);

  try {
    const page = await browser.newPage();

    await page.setViewport({
      ...EXPORT_VIEWPORT,
      deviceScaleFactor: 2,
    });
    if (cookieHeader) {
      await page.setExtraHTTPHeaders({
        cookie: cookieHeader,
      });
    }
    await page.emulateMediaType("screen");
    await page.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
    ]);
    await page.goto(url, {
      waitUntil: "networkidle0",
    });
    await page.evaluate(async () => {
      document.documentElement.classList.remove("dark");
      document.documentElement.style.colorScheme = "light";
      document.body.style.colorScheme = "light";
      await document.fonts.ready;
    });

    const element = await page.waitForSelector(selector, { visible: true });
    if (!element) {
      throw new Error(`Export element not found or not visible: ${selector}`);
    }

    const png = await element.screenshot({
      type: "png",
    });

    return Buffer.from(png);
  } finally {
    await browser.close();
  }
}

export async function renderHtmlPageElementToPng(input: RenderHtmlPageElementToPngInput) {
  const browserBinding = resolveBrowserBinding();
  if (!browserBinding) {
    throw new Error(
      "Cloudflare Browser Rendering is not configured (BROWSER binding is missing).",
    );
  }

  return renderWithCloudflareBrowser(browserBinding, input);
}
