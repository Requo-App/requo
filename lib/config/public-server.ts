import "server-only";

import { getConfig } from "./load";
import type { PublicSettings } from "./public";

function readEnv(name: string): string | null {
  const value = process.env[name]?.trim();
  return value || null;
}

/** Resolve browser-visible settings from runtime configuration and environment. */
export function getRuntimePublicSettings(): PublicSettings {
  const { identity, limits } = getConfig();

  return {
    trialDays: limits.trialDays,
    sentryDsn: readEnv("NEXT_PUBLIC_SENTRY_DSN"),
    supabaseUrl: readEnv("NEXT_PUBLIC_SUPABASE_URL"),
    supabaseKey:
      readEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") ??
      readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") ??
      "",
    vapidPublicKey: readEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY"),
    legal: {
      companyName: identity.companyName,
      productName: identity.productName,
      supportEmail: identity.supportEmail,
      privacyEmail: identity.privacyEmail,
      domain: identity.domain,
      address: identity.legal.address,
      country: identity.legal.country,
      effectiveDate: identity.legal.effectiveDate,
      hostingProvider: identity.legal.hostingProvider,
      storageProvider: identity.legal.storageProvider,
      paymentProvider: identity.legal.paymentProvider,
      governingLaw: identity.legal.governingLaw,
      venue: identity.legal.venue,
      legalMode: identity.legalMode,
      externalLegalUrls: {
        terms: identity.legalUrls.terms,
        privacy: identity.legalUrls.privacy,
        dpa: identity.legalUrls.dpa,
        security: identity.legalUrls.security,
      },
    },
  };
}
