import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

export const EXPORT_VIEWPORT = {
  width: 1440,
  height: 2000,
} as const;

export type RenderHtmlPageInput = {
  url: string;
  cookieHeader?: string | null;
  title?: string;
};

export type RenderHtmlPageElementToPngInput = RenderHtmlPageInput & {
  selector: string;
};

type BrowserBinding = { fetch: typeof fetch };
type PuppeteerModule = (typeof import("@cloudflare/puppeteer"))["default"];
type Browser = Awaited<ReturnType<PuppeteerModule["launch"]>>;
type Page = Awaited<ReturnType<Browser["newPage"]>>;

/**
 * The Browser Run binding on Workers, if one is configured. Mirrors the
 * defensive `getCloudflareContext()` pattern in `lib/db/client.ts`: the
 * getter throws outside a Worker request, so resolve in try/catch and let
 * Node hosts fall back to Playwright.
 */
export function resolveBrowserBinding(): BrowserBinding | undefined {
  try {
    const binding = (getCloudflareContext().env as { BROWSER?: unknown })
      .BROWSER;
    if (
      binding &&
      typeof binding === "object" &&
      "fetch" in binding &&
      typeof (binding as { fetch?: unknown }).fetch === "function"
    ) {
      return binding as BrowserBinding;
    }
  } catch {
    // Not inside a Worker request (build, Node server, script): no binding.
  }

  return undefined;
}

async function withCloudflarePage<T>(
  binding: BrowserBinding,
  input: RenderHtmlPageInput,
  mediaType: "screen" | "print",
  run: (page: Page) => Promise<T>,
): Promise<T> {
  // Dynamic import only: `@cloudflare/puppeteer` targets workerd (its
  // `launch` takes the Browser Run binding), so it must never be pulled
  // into a Node bundle by static analysis.
  const puppeteer = (await import("@cloudflare/puppeteer")).default;
  const browser = await puppeteer.launch(binding);

  try {
    const page = await browser.newPage();

    await page.setViewport({
      ...EXPORT_VIEWPORT,
      deviceScaleFactor: 2,
    });
    if (input.cookieHeader) {
      await page.setExtraHTTPHeaders({
        cookie: input.cookieHeader,
      });
    }
    await page.emulateMediaType(mediaType);
    await page.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
    ]);
    await page.goto(input.url, {
      waitUntil: "networkidle0",
    });
    await page.evaluate(
      async (title) => {
        document.documentElement.classList.remove("dark");
        document.documentElement.style.colorScheme = "light";
        document.body.style.colorScheme = "light";
        if (title) {
          document.title = title;
        }
        await document.fonts.ready;
      },
      input.title,
    );

    return await run(page);
  } finally {
    await browser.close();
  }
}

async function requireCloudflarePage<T>(
  input: RenderHtmlPageInput,
  mediaType: "screen" | "print",
  run: (page: Page) => Promise<T>,
): Promise<T> {
  const browserBinding = resolveBrowserBinding();
  if (!browserBinding) {
    throw new Error(
      "Cloudflare Browser Rendering is not configured (BROWSER binding is missing).",
    );
  }

  return withCloudflarePage(browserBinding, input, mediaType, run);
}

export async function renderHtmlPageElementToPng(
  input: RenderHtmlPageElementToPngInput,
): Promise<Buffer> {
  return requireCloudflarePage(input, "screen", async (page) => {
    const element = await page.waitForSelector(input.selector, { visible: true });
    if (!element) {
      throw new Error(`Export element not found or not visible: ${input.selector}`);
    }

    const png = await element.screenshot({
      type: "png",
    });

    return Buffer.from(png);
  });
}

/**
 * Browser Run prints the page directly to PDF, so Workers never run the
 * PNG-to-PDF conversion (and its pdf-lib CPU cost) in the request isolate.
 */
export async function renderHtmlPageElementToPdf(
  input: RenderHtmlPageInput,
): Promise<Buffer> {
  return requireCloudflarePage(input, "print", async (page) => {
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });

    return Buffer.from(pdf);
  });
}
