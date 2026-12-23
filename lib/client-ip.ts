import "server-only";

import { parseDeploymentMode } from "@/lib/deployment-mode";
import { env } from "@/lib/env";

const zeroedIpv6Address = "0000:0000:0000:0000:0000:0000:0000:0000";

export type ClientIpHeaderStore = Pick<Headers, "get">;

export function isUsableClientIp(headerValue: string | null | undefined) {
  if (!headerValue) {
    return false;
  }

  const normalizedValue = headerValue.trim().toLowerCase();

  return Boolean(
    normalizedValue &&
      normalizedValue !== "unknown" &&
      normalizedValue !== "::" &&
      normalizedValue !== zeroedIpv6Address,
  );
}

/**
 * Trusted header carrying the client IP. Cloudflare sets `cf-connecting-ip`
 * itself; self-hosted installs rely on the reverse proxy header named by
 * `REQUO_CLIENT_IP_HEADER` (default `x-real-ip`).
 */
export function getClientIpHeaderName() {
  if (parseDeploymentMode(env.REQUO_DEPLOYMENT_MODE) === "cloud") {
    return "cf-connecting-ip";
  }

  return (env.REQUO_CLIENT_IP_HEADER ?? "x-real-ip").trim().toLowerCase();
}

export function getClientIpAddress(
  headerStore: ClientIpHeaderStore,
): string | null {
  const value = headerStore.get(getClientIpHeaderName())?.trim();

  // A comma-separated list is client-influenced unless the proxy overwrites it.
  if (!value || value.includes(",") || !isUsableClientIp(value)) {
    return null;
  }

  return value;
}
