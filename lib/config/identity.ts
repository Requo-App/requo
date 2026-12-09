import "server-only";

import { getConfig } from "./load";
import type { IdentityConfig } from "./schema";

export function getIdentity(): IdentityConfig {
  return getConfig().identity;
}

export function getProductName(): string {
  return getIdentity().productName;
}

export function getSupportEmail(): string {
  return getIdentity().supportEmail;
}

/** Public documentation URL, or null when the operator has disabled the link. */
export function getHelpCenterUrl(): string | null {
  return getIdentity().helpCenterUrl;
}

export function getLegalMode(): IdentityConfig["legalMode"] {
  return getIdentity().legalMode;
}

/**
 * External legal document URL, or null when the operator has not provided one.
 * The legal routes render a clear "not configured" page in that case.
 */
export function getExternalLegalUrl(
  key: keyof IdentityConfig["legalUrls"],
): string | null {
  return getIdentity().legalUrls[key];
}
