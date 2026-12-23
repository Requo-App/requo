import { pathToFileURL } from "node:url";

const DEFAULT_BASE_URL = "https://requo.app";
const HEALTH_PATH = "/api/health";
const PUBLIC_PAGE_PATH = "/";

function hasNoStore(cacheControl) {
  return (cacheControl ?? "")
    .toLowerCase()
    .split(",")
    .map((directive) => directive.trim())
    .includes("no-store");
}

function isHealthPayload(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const keys = Object.keys(value);
  return keys.length === 1 && keys[0] === "status" && value.status === "ok";
}

async function checkOnce(root, fetchImpl) {
  const healthUrl = `${root}${HEALTH_PATH}`;
  const health = await fetchImpl(healthUrl, {
    cache: "no-store",
    headers: { accept: "application/json" },
    redirect: "manual",
  });
  if (health.status !== 200) {
    throw new Error(`${healthUrl} returned HTTP ${health.status}`);
  }
  if (!hasNoStore(health.headers.get("cache-control"))) {
    throw new Error(`${healthUrl} is missing Cache-Control: no-store`);
  }
  let payload;
  try {
    payload = await health.json();
  } catch {
    throw new Error(`${healthUrl} did not return JSON`);
  }
  if (!isHealthPayload(payload)) {
    throw new Error(
      `${healthUrl} returned unexpected payload: ${JSON.stringify(payload)}`,
    );
  }

  const pageUrl = `${root}${PUBLIC_PAGE_PATH}`;
  const page = await fetchImpl(pageUrl, {
    headers: { accept: "text/html" },
    redirect: "follow",
  });
  if (page.status !== 200) {
    throw new Error(`${pageUrl} returned HTTP ${page.status}`);
  }
  const contentType = (page.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.includes("text/html")) {
    throw new Error(
      `${pageUrl} returned ${contentType || "no content-type"} instead of HTML`,
    );
  }
  const body = await page.text();
  if (!/<html[\s>]/i.test(body)) {
    throw new Error(`${pageUrl} did not return an HTML page`);
  }

  return { healthUrl, pageUrl };
}

export async function verifyDeployment(options = {}) {
  const baseUrl =
    options.baseUrl ??
    process.env.REQUO_DEPLOY_VERIFY_URL?.trim() ??
    DEFAULT_BASE_URL;
  const root = baseUrl.replace(/\/+$/, "");
  const attempts = Math.max(
    1,
    Number(options.attempts ?? process.env.REQUO_DEPLOY_VERIFY_ATTEMPTS ?? 5) ||
      5,
  );
  const retryDelayMs = Math.max(
    0,
    Number(
      options.retryDelayMs ??
        process.env.REQUO_DEPLOY_VERIFY_DELAY_MS ??
        2000,
    ) || 0,
  );
  const fetchImpl = options.fetchImpl ?? fetch;
  const logger = options.logger ?? console;

  let lastError = new Error("Deploy verification did not run.");
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const result = await checkOnce(root, fetchImpl);
      logger.log(
        `Deploy verified: ${result.healthUrl} 200 {"status":"ok"} and ${result.pageUrl} 200 HTML.`,
      );
      return result;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt < attempts) {
        logger.warn(
          `Deploy verification attempt ${attempt}/${attempts} failed: ${lastError.message}`,
        );
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
      }
    }
  }

  throw lastError;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  verifyDeployment().catch((error) => {
    console.error(`Deploy verification failed: ${error.message}`);
    process.exitCode = 1;
  });
}
