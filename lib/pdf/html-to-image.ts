import "server-only";

import { createRequire } from "node:module";

import {
  createPdfFromPng,
} from "./png-to-pdf";
import {
  EXPORT_VIEWPORT,
  renderHtmlPageElementToPdf as renderCloudflarePdf,
  renderHtmlPageElementToPng as renderCloudflarePng,
  resolveBrowserBinding,
  type RenderHtmlPageElementToPngInput,
  type RenderHtmlPageInput,
} from "./html-to-image-cf";

async function renderWithPlaywright({
  url,
  selector,
  cookieHeader,
}: RenderHtmlPageElementToPngInput): Promise<Buffer> {
  // Indirect runtime import on purpose: on Workers this module is replaced by
  // html-to-image-cf.ts, but Node bundles still resolve Playwright at runtime.
  // An eval'd import() is invisible to bundlers; the Node build resolves it.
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

export async function renderHtmlPageElementToPng(
  input: RenderHtmlPageElementToPngInput,
): Promise<Buffer> {
  const browserBinding = resolveBrowserBinding();

  if (browserBinding) {
    return renderCloudflarePng(input);
  }

  return renderWithPlaywright(input);
}

export async function renderHtmlPageElementToPdf(
  input: RenderHtmlPageInput,
): Promise<Buffer> {
  const browserBinding = resolveBrowserBinding();

  if (browserBinding) {
    return renderCloudflarePdf(input);
  }

  // Node hosts keep the Playwright screenshot -> PNG -> PDF path.
  const png = await renderWithPlaywright({
    url: input.url,
    selector: "[data-export-document]",
    cookieHeader: input.cookieHeader,
  });

  return Buffer.from(await createPdfFromPng({ png, title: input.title }));
}
