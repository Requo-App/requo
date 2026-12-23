#!/usr/bin/env node
// Smoke test for the self-hosted Docker image:
// sign up, onboard a business, submit a public inquiry, then turn the inquiry
// into a quote and mark it sent manually.
//
// Requires a reachable server at PLAYWRIGHT_BASE_URL (default
// http://localhost:3000) with email verification disabled and no email
// provider configured.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

import { chromium } from "@playwright/test";

const baseUrl = (
  process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");
const artifactsDir =
  process.env.DOCKER_SMOKE_ARTIFACTS_DIR ?? "test-results/docker-smoke";
const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const ownerEmail = `docker-smoke-owner-${runId}@example.com`;
const ownerPassword = "docker-smoke-password-123";
const customerName = "Docker Smoke Customer";
const customerEmail = `docker-smoke-customer-${runId}@example.com`;
const businessName = `Docker Smoke Studio ${runId}`;
const serviceName = "Docker smoke service";

function log(message) {
  console.log(`docker-smoke: ${message}`);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function selectCombobox(page, id, optionName) {
  await page.locator(`#${id}`).click();
  await page.getByRole("option", { name: optionName }).click();
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    baseURL: baseUrl,
    viewport: { width: 1280, height: 900 },
    // Self-hosted mode reads x-real-ip by default; mirror a reverse proxy.
    extraHTTPHeaders: { "x-real-ip": "127.0.0.1" },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  page.setDefaultNavigationTimeout(60_000);

  try {
    log(`opening ${baseUrl}`);
    await page.goto(`${baseUrl}/signup`, { waitUntil: "domcontentloaded" });

    log("signing up");
    await page.locator("#signup-first-name").fill("Docker");
    await page.locator("#signup-last-name").fill("Smoke");
    await page.locator("#signup-email").fill(ownerEmail);
    await page.locator("#password").fill(ownerPassword);
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL((url) => url.pathname === "/onboarding");
    await page.locator("#onboarding-business-name").waitFor({ state: "visible" });

    log("creating a business");
    await page.locator("#onboarding-business-name").fill(businessName);
    const slug = await page.locator("#onboarding-business-slug").inputValue();
    if (!slug) {
      throw new Error("Onboarding did not generate a business slug.");
    }
    await page.getByText("Available", { exact: true }).waitFor({ state: "visible" });

    for (const [id, value] of [
      ["onboarding-first-name", "Docker"],
      ["onboarding-last-name", "Smoke"],
    ]) {
      const field = page.locator(`#${id}`);
      if ((await field.count()) > 0 && !(await field.inputValue())) {
        await field.fill(value);
      }
    }

    await selectCombobox(
      page,
      "onboarding-business-type",
      "General project services",
    );
    await selectCombobox(page, "onboarding-customer-contact", "Email");

    await page.locator("#onboarding-country-code").click();
    await page.getByPlaceholder("Search country").fill("United States");
    await page
      .getByRole("option", { name: /United States of America/ })
      .click();

    await page.locator("#onboarding-default-currency").click();
    await page.getByPlaceholder("Search currency").fill("USD");
    await page
      .getByRole("option", { name: "USD · US Dollar", exact: true })
      .click();

    await page.getByRole("button", { name: "Continue", exact: true }).click();

    await page
      .getByText("How do you usually sell the work?")
      .waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Project quote/ }).click();
    await page.getByRole("button", { name: "Continue", exact: true }).click();

    await page
      .getByText("Which services do you offer?")
      .waitFor({ state: "visible" });
    await page.getByLabel("Service 1 name").fill(serviceName);
    await page.getByRole("button", { name: "Finish setup", exact: true }).click();

    await page.waitForURL((url) => url.pathname === `/${slug}/home`);

    log("submitting a public inquiry");
    await page.goto(`${baseUrl}/inquire/${slug}`, {
      waitUntil: "domcontentloaded",
    });
    await page.locator("#inquiry-customerName:visible").fill(customerName);
    await page.locator("#inquiry-customerEmail:visible").fill(customerEmail);
    await page
      .locator("#inquiry-details:visible")
      .fill("Docker smoke test inquiry details.");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await page
      .getByRole("heading", { name: "Inquiry received." })
      .waitFor({ state: "visible" });
    await page.waitForURL((url) => url.searchParams.get("submitted") === "1");

    log("opening the inquiry and creating a quote");
    await page.goto(`${baseUrl}/${slug}/inquiries`, {
      waitUntil: "domcontentloaded",
    });
    const inquiryLink = page
      .getByRole("link", { name: new RegExp(escapeRegExp(customerName)) })
      .filter({ visible: true })
      .first();
    await inquiryLink.click();
    await page.waitForURL(
      (url) =>
        url.pathname.startsWith(`/${slug}/inquiries/`) &&
        url.pathname !== `/${slug}/inquiries`,
    );
    const createQuoteLink = page
      .getByRole("link", { name: "Create new quote" })
      .filter({ visible: true })
      .first();
    await createQuoteLink.waitFor({ state: "visible" });
    await createQuoteLink.click();
    await page.waitForURL(
      (url) =>
        url.pathname === `/${slug}/quotes/new` &&
        url.searchParams.has("inquiryId"),
    );
    await page
      .getByRole("heading", { name: "Turn this inquiry into a quote" })
      .waitFor({ state: "visible" });

    await page.getByLabel("Item 1 description").fill(serviceName);
    await page.getByLabel("Item 1 unit price").fill("150");
    await page
      .getByRole("button", { name: "Create draft quote", exact: true })
      .click();
    await page.waitForURL(
      (url) =>
        url.pathname.startsWith(`/${slug}/quotes/`) &&
        url.pathname !== `/${slug}/quotes/new`,
    );

    log("marking the quote sent manually");
    await page
      .getByRole("button", { name: "Send", exact: true })
      .waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Send", exact: true }).click();
    const sendDialog = page.getByRole("dialog", { name: "Send quote" });
    await sendDialog.waitFor({ state: "visible" });
    await sendDialog
      .getByRole("button", { name: "Mark as sent manually" })
      .click();
    // Once the quote is sent, the detail header swaps the send control for the
    // status badge and unmounts the dialog. Click Done if it is still open.
    await page
      .getByText("Sent", { exact: true })
      .filter({ visible: true })
      .first()
      .waitFor({ state: "visible" });
    const doneButton = page.getByRole("button", { name: "Done", exact: true });
    if (await doneButton.isVisible().catch(() => false)) {
      await doneButton.click();
    }

    log(`passed (business slug: ${slug})`);
  } catch (error) {
    try {
      await mkdir(artifactsDir, { recursive: true });
      await page.screenshot({
        path: path.join(artifactsDir, "failure.png"),
        fullPage: true,
      });
      await writeFile(
        path.join(artifactsDir, "failure.html"),
        await page.content(),
        "utf8",
      );
      console.error(`docker-smoke: failed at ${page.url()}`);
      console.error(`docker-smoke: artifacts written to ${artifactsDir}`);
    } catch (artifactError) {
      console.error(
        "docker-smoke: could not capture failure artifacts:",
        artifactError,
      );
    }
    throw error;
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
