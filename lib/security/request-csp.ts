import { getContentSecurityPolicyHeader } from "./csp";

function envValue(env: NodeJS.ProcessEnv, name: string): string | undefined {
  return env[name]?.trim() || undefined;
}

// A browser upload can go directly to S3, so the CSP needs the origin of the
// presigned upload URL. Custom endpoints may use path-style or virtual-host
// addressing; allow both derived forms.
function getS3UploadUrls(env: NodeJS.ProcessEnv): string[] {
  const endpoint = envValue(env, "S3_ENDPOINT");
  const bucket = envValue(env, "S3_BUCKET");
  const region = envValue(env, "S3_REGION");
  const urls: string[] = [];

  if (endpoint) {
    urls.push(endpoint);
  }

  if (bucket) {
    if (!endpoint) {
      const regionSuffix = region && region !== "auto" ? `.${region}` : "";
      urls.push(`https://${bucket}.s3${regionSuffix}.amazonaws.com`);

      if (region && region !== "auto") {
        // S3_FORCE_PATH_STYLE puts the bucket in the path instead of the host.
        urls.push(`https://s3.${region}.amazonaws.com`);
      }
    } else {
      try {
        const url = new URL(endpoint);

        if (!url.hostname.startsWith(`${bucket}.`)) {
          urls.push(`${url.protocol}//${bucket}.${url.host}`);
        }
      } catch {
        // The adapter reports an invalid endpoint; CSP ignores malformed URLs.
      }
    }
  }

  return urls;
}

// Operator-supplied CSP origins. Only absolute https origins (wss for connect)
// are accepted; wildcard/data:/unsafe-eval additions are rejected.
function cspOrigins(
  env: NodeJS.ProcessEnv,
  name: string,
  allowedProtocols: string[],
): string[] {
  const raw = env[name]?.trim();
  if (!raw) return [];
  const values = raw.startsWith("[")
    ? (JSON.parse(raw) as unknown)
    : raw.split(",").map((item) => item.trim());
  if (!Array.isArray(values)) {
    throw new Error(`${name} must be a comma-separated list or JSON array of origins.`);
  }
  return values.filter((value): value is string => {
    if (typeof value !== "string") return false;
    if (value.includes("*") || value.includes("data:") || value.includes("unsafe-eval")) {
      throw new Error(`${name}: invalid origin "${value}".`);
    }
    try {
      const url = new URL(value);
      return allowedProtocols.includes(url.protocol);
    } catch {
      throw new Error(`${name}: invalid origin "${value}".`);
    }
  });
}

/**
 * Build the enforced CSP from the current process environment. Called by the
 * proxy per request so storage, Supabase, Sentry, Turnstile and extra origins
 * follow the container's runtime environment without a rebuild.
 */
export function getRequestContentSecurityPolicyHeader(
  env: NodeJS.ProcessEnv = process.env,
) {
  // Only advertise Supabase origins when this deployment actually uses them.
  // A local/S3 install with Realtime disabled should not ship a dead origin.
  const storageDriver =
    envValue(env, "REQUO_STORAGE_DRIVER") ??
    (envValue(env, "NEXT_PUBLIC_SUPABASE_URL") ? "supabase" : "local");
  const realtimeDriver =
    envValue(env, "REQUO_REALTIME_DRIVER") ??
    (envValue(env, "SUPABASE_JWT_SECRET") ? "supabase" : "none");
  const supabaseCspUrl =
    storageDriver === "supabase" || realtimeDriver === "supabase"
      ? envValue(env, "NEXT_PUBLIC_SUPABASE_URL")
      : undefined;

  return getContentSecurityPolicyHeader("enforce", {
    extra: {
      connectSrc: cspOrigins(env, "REQUO_CSP_CONNECT_SRC", ["https:", "wss:"]),
      frameSrc: cspOrigins(env, "REQUO_CSP_FRAME_SRC", ["https:"]),
      imgSrc: cspOrigins(env, "REQUO_CSP_IMG_SRC", ["https:"]),
      scriptSrc: cspOrigins(env, "REQUO_CSP_SCRIPT_SRC", ["https:"]),
      styleSrc: cspOrigins(env, "REQUO_CSP_STYLE_SRC", ["https:"]),
    },
    isProduction: env.NODE_ENV === "production",
    sentryDsn: envValue(env, "NEXT_PUBLIC_SENTRY_DSN"),
    storageUploadUrls:
      storageDriver === "s3" ? getS3UploadUrls(env) : undefined,
    supabaseUrl: supabaseCspUrl,
    turnstileSiteKey: envValue(env, "NEXT_PUBLIC_TURNSTILE_SITE_KEY"),
  });
}
