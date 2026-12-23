#!/usr/bin/env node
// Verifies that the same self-hosted image serves two differently branded
// installations from runtime environment alone: metadata, site URL, discovery
// files, legal identity, browser public settings, and per-request CSP.
import assert from "node:assert/strict";
import process from "node:process";

const installations = [
  {
    cspExtra: null,
    domain: process.env.BRAND_A_DOMAIN ?? "https://quotes.example.com",
    legalMode: "external",
    name: process.env.BRAND_A_NAME ?? "Acme Quotes",
    privacyEmail: "privacy@example.com",
    supportEmail: "support@example.com",
    url: (process.env.BRAND_A_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
  },
  {
    cspExtra:
      process.env.BRAND_B_CSP_EXTRA ?? "https://api.boreal.example.com",
    domain: process.env.BRAND_B_DOMAIN ?? "https://boreal.example.com",
    legalMode: "generic",
    name: process.env.BRAND_B_NAME ?? "Boreal Desk",
    privacyEmail: "privacy@boreal.example.com",
    supportEmail: "support@boreal.example.com",
    url: (process.env.BRAND_B_URL ?? "http://localhost:3100").replace(/\/+$/, ""),
  },
];

const htmlEntities = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#x27;": "'",
};

function decodeHtml(value) {
  return value.replace(
    /&(?:amp|lt|gt|quot|#x27);/g,
    (entity) => htmlEntities[entity] ?? entity,
  );
}

function metaContents(html, key) {
  const contents = [];
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const name =
      tag.match(/\b(?:property|name)="([^"]*)"/i)?.[1] ??
      tag.match(/\b(?:property|name)='([^']*)'/i)?.[1];
    if (name !== key) continue;
    const content =
      tag.match(/\bcontent="([^"]*)"/i)?.[1] ??
      tag.match(/\bcontent='([^']*)'/i)?.[1];
    if (content !== undefined) contents.push(decodeHtml(content));
  }
  return contents;
}

function metaContent(html, key) {
  return metaContents(html, key)[0] ?? null;
}

function titleOf(html) {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  return title ? decodeHtml(title) : null;
}

function hasRuntimeSetting(html, key, value) {
  const pair = `${JSON.stringify(key)}:${JSON.stringify(value)}`;
  const escapedPair = JSON.stringify(pair).slice(1, -1);
  return html.includes(pair) || html.includes(escapedPair);
}

async function fetchChecked(url, expectedStatus, label) {
  const response = await fetch(url, { redirect: "manual" });
  assert.equal(response.status, expectedStatus, `${label}: status ${response.status}`);
  return response;
}

async function checkInstallation(installation, other) {
  const { name, domain, url, supportEmail, privacyEmail, legalMode } =
    installation;
  const label = `${name} (${url})`;

  const home = await fetchChecked(`${url}/`, 200, `${label} home`);
  const html = await home.text();
  const title = titleOf(html);
  assert.ok(title?.includes(name), `${label}: title missing brand: ${title}`);
  assert.equal(
    metaContent(html, "og:site_name"),
    name,
    `${label}: og:site_name`,
  );
  const ogUrl = metaContent(html, "og:url");
  assert.equal(
    ogUrl ? new URL(ogUrl).origin : null,
    new URL(domain).origin,
    `${label}: og:url ${ogUrl}`,
  );
  assert.ok(
    hasRuntimeSetting(html, "productName", name),
    `${label}: runtime public settings missing brand`,
  );
  assert.ok(
    hasRuntimeSetting(html, "supportEmail", supportEmail),
    `${label}: runtime public settings missing support email`,
  );

  const csp = home.headers.get("content-security-policy");
  assert.ok(csp?.includes("default-src 'self'"), `${label}: CSP missing`);
  assert.ok(
    csp.includes("upgrade-insecure-requests"),
    `${label}: production CSP missing upgrade-insecure-requests`,
  );
  if (installation.cspExtra) {
    assert.ok(
      csp.includes(installation.cspExtra),
      `${label}: CSP missing runtime origin ${installation.cspExtra}`,
    );
  }
  if (other.cspExtra) {
    assert.ok(
      !csp.includes(other.cspExtra),
      `${label}: CSP leaked other deployment origin ${other.cspExtra}`,
    );
  }

  const robots = await (await fetchChecked(`${url}/robots.txt`, 200, `${label} robots`)).text();
  assert.ok(
    robots.includes(`Host: ${domain}`),
    `${label}: robots host not runtime domain: ${robots}`,
  );
  assert.ok(
    robots.includes(`Sitemap: ${domain}/sitemap.xml`),
    `${label}: robots sitemap not runtime domain`,
  );

  const sitemap = await (await fetchChecked(`${url}/sitemap.xml`, 200, `${label} sitemap`)).text();
  assert.ok(sitemap.includes(domain), `${label}: sitemap missing runtime domain`);
  assert.ok(
    !sitemap.includes(other.domain),
    `${label}: sitemap leaked other deployment domain`,
  );

  const llms = await (await fetchChecked(`${url}/llms.txt`, 200, `${label} llms`)).text();
  assert.ok(
    llms.startsWith(`# ${name}\n`),
    `${label}: llms.txt brand mismatch: ${llms.slice(0, 60)}`,
  );

  const privacyResponse = await fetchChecked(
    `${url}/privacy`,
    200,
    `${label} privacy`,
  );
  const privacyHtml = await privacyResponse.text();
  assert.ok(
    titleOf(privacyHtml)?.includes(name),
    `${label}: privacy title missing brand`,
  );
  assert.ok(
    metaContent(privacyHtml, "description")?.includes(name),
    `${label}: privacy description missing brand`,
  );

  if (legalMode === "generic") {
    assert.ok(
      privacyHtml.includes(privacyEmail),
      `${label}: generic legal page missing runtime privacy email`,
    );
  }

  // Cache Components commits to 200 before notFound() renders; Next adds noindex.
  const missing = await fetchChecked(
    `${url}/runtime-brand-missing-page`,
    200,
    `${label} not-found`,
  );
  const missingHtml = await missing.text();
  assert.ok(
    titleOf(missingHtml)?.includes(name),
    `${label}: not-found title missing brand`,
  );
  assert.ok(
    metaContents(missingHtml, "robots").some((value) => value.includes("noindex")),
    `${label}: not-found response missing noindex`,
  );

  console.log(`docker-runtime-brand-smoke: ${label} OK`);
}

for (const [index, installation] of installations.entries()) {
  await checkInstallation(installation, installations[1 - index]);
}
console.log("docker-runtime-brand-smoke: passed");
