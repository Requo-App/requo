import "server-only";

import { createRequire } from "node:module";

import { getCloudflareContext } from "@opennextjs/cloudflare";

const EXPORT_VIEWPORT = {
  width: 1440,
  height: 2000,
} as const;

type RenderHtmlPageElementToPngInput = {
  url: string;
  selector: string;
  cookieHeader?: string | null;
};

/**
 * The Browser Run binding on Workers, if one is configured. Mirrors the
 * defensive `getCloudflareContext()` pattern in `lib/db/client.ts`: the
 * getter throws outside a Worker request, so resolve in try/catch and
 * fall back to the Playwright path on Node hosts (self-host/dev).
 */
function resolveBrowserBinding(): { fetch: typeof fetch } | undefined {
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
    // Not inside a Worker request (build, Node server, script): Playwright.
  }

  return undefined;
}

/**
 * Force the light appearance the export assumes: drop the app's `dark`
 * class and pin `color-scheme` regardless of the visitor's OS preference.
 * Duplicated per backend below on purpose — Playwright and Puppeteer page
 * APIs differ enough (contexts/locators vs pages/element handles) that a
 * shared adapter would cost more than these six lines.
 */
async function renderWithCloudflareBrowser(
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

async function renderWithPlaywright({
  url,
  selector,
  cookieHeader,
}: RenderHtmlPageElementToPngInput): Promise<Buffer> {
  // Indirect runtime import on purpose: @playwright/test is externalized
  // (serverExternalPackages), but any statically analyzable specifier still
  // gets traced/copied into the Workers bundle and breaks its esbuild pass
  // on chromium-bidi. An eval'd import() is invisible to bundlers; on
  // Workers the Browser Run path above replaces it when a binding exists.
  // Variable specifier: bundlers cannot trace it (see above), while Node
  // resolves it at runtime.
  const specifier = "@playwright/test";
  let playwright: typeof import("@playwright/test");
  try {
    const dynamicImport = eval("import") as (
      specifier: string,
    ) => Promise<typeof import("@playwright/test")>;
    playwright = await dynamicImport(specifier);
  } catch {
    // Some Node runtimes (e.g. the Next server chunk loader) reject the
    // eval'd ESM import; fall back to CJS require for the same package.
    playwright = createRequire(import.meta.url)(specifier);
  }
  const { chromium } = playwright;

  const browser = await chromium.launch();

  try {
    const context = await browser.newContext({
      colorScheme: "light",
      deviceScaleFactor: 2,
      viewport: EXPORT_VIEWPORT,
      extraHTTPHeaders: cookieHeader
        ? {
            cookie: cookieHeader,
          }
        : undefined,
    });
    const page = await context.newPage();

    await page.emulateMedia({
      media: "screen",
    });
    await page.goto(url, {
      waitUntil: "networkidle",
    });
    await page.evaluate(async () => {
      document.documentElement.classList.remove("dark");
      document.documentElement.style.colorScheme = "light";
      document.body.style.colorScheme = "light";
      await document.fonts.ready;
    });

    const documentElement = page.locator(selector);
    await documentElement.waitFor({ state: "visible" });

    const png = await documentElement.screenshot({
      animations: "disabled",
      caret: "hide",
      type: "png",
    });

    await context.close();

    return png;
  } finally {
    await browser.close();
  }
}

export async function renderHtmlPageElementToPng({
  url,
  selector,
  cookieHeader,
}: {
  url: string;
  selector: string;
  cookieHeader?: string | null;
}) {
  const input = { url, selector, cookieHeader };
  const browserBinding = resolveBrowserBinding();

  if (browserBinding) {
    return renderWithCloudflareBrowser(browserBinding, input);
  }

  return renderWithPlaywright(input);
}
