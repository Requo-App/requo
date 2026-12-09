import "server-only";

import { notFound } from "next/navigation";

import { getExternalLegalUrl, getLegalMode } from "./identity";
import { isMarketingEnabled } from "./features";

/**
 * Gate a Cloud marketing route. Self-hosted installs default to no marketing
 * surface, so these pages 404 unless the operator explicitly enables them.
 */
export function requireMarketingEnabled(): void {
  if (!isMarketingEnabled()) notFound();
}

export type LegalRouteKey = "terms" | "privacy" | "dpa" | "security" | "subprocessors";

export type LegalRouteBehavior =
  | { kind: "render" }
  | { kind: "external"; url: string }
  | { kind: "not-configured" };

/**
 * Resolve how a legal route should behave for this deployment.
 * - `requo`/`generic`: render the built-in page.
 * - `external`: redirect to the configured URL, or show a not-configured page.
 *   Subprocessors are hidden entirely in external mode unless configured.
 */
export function resolveLegalRoute(key: LegalRouteKey): LegalRouteBehavior {
  const mode = getLegalMode();
  if (mode !== "external") return { kind: "render" };

  const url = getExternalLegalUrl(
    key === "subprocessors" ? "security" : key,
  );
  if (key === "subprocessors") {
    // Subprocessors are operator-specific; never show Requo's vendor list.
    const configured = getExternalLegalUrl("security");
    return configured ? { kind: "external", url: configured } : { kind: "not-configured" };
  }
  if (url) return { kind: "external", url };
  return { kind: "not-configured" };
}

/** Call from a legal page to decide what to render. */
export function enforceLegalRoute(key: LegalRouteKey): LegalRouteBehavior {
  return resolveLegalRoute(key);
}
