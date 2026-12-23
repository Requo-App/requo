/**
 * Client-safe build-time defaults and the runtime public settings store.
 *
 * Defaults mirror `config/defaults.json`. The root layout resolves runtime
 * values from `lib/config` and passes them to `PublicSettingsProvider`; the
 * server seeds the same store in `initializeServerConfig()` so server renders
 * and client hydration see configured values without a rebuild.
 */
import defaults from "../../config/defaults.json";
import plans from "../../config/plans.json";

export const DEFAULT_PRODUCT_NAME: string = defaults.identity.productName;
export const DEFAULT_LOGO_MODE: "glyph" | "none" | "image" =
  defaults.identity.logoMode as "glyph" | "none" | "image";

export type PublicLegalConfig = {
  companyName: string;
  productName: string;
  supportEmail: string;
  privacyEmail: string;
  domain: string;
  address: string;
  country: string;
  effectiveDate: string;
  hostingProvider: string;
  storageProvider: string;
  paymentProvider: string;
  governingLaw: string;
  venue: string;
  legalMode: "requo" | "generic" | "external";
  externalLegalUrls: {
    terms: string | null;
    privacy: string | null;
    dpa: string | null;
    security: string | null;
  };
};

export type PublicSettings = {
  trialDays: number;
  sentryDsn: string | null;
  supabaseUrl: string | null;
  supabaseKey: string;
  vapidPublicKey: string | null;
  legal: PublicLegalConfig;
};

export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  trialDays: plans.trialDays,
  sentryDsn: null,
  supabaseUrl: null,
  supabaseKey: "",
  vapidPublicKey: null,
  legal: {
    companyName: defaults.identity.companyName,
    productName: defaults.identity.productName,
    supportEmail: defaults.identity.supportEmail,
    privacyEmail: defaults.identity.privacyEmail,
    domain: defaults.identity.domain,
    address: defaults.identity.legal.address,
    country: defaults.identity.legal.country,
    effectiveDate: defaults.identity.legal.effectiveDate,
    hostingProvider: defaults.identity.legal.hostingProvider,
    storageProvider: defaults.identity.legal.storageProvider,
    paymentProvider: defaults.identity.legal.paymentProvider,
    governingLaw: defaults.identity.legal.governingLaw,
    venue: defaults.identity.legal.venue,
    legalMode: defaults.identity.legalMode as PublicLegalConfig["legalMode"],
    externalLegalUrls: {
      terms: null,
      privacy: null,
      dpa: null,
      security: null,
    },
  },
};

declare global {
  // Set by an inline beforeInteractive script in the root layout so client
  // error boundaries that render outside providers still see runtime values.
  var __REQUO_PUBLIC_SETTINGS__: PublicSettings | undefined;
}

let current: PublicSettings | null = null;

export function setPublicSettings(settings: PublicSettings): void {
  current = settings;
}

/** Runtime store, the browser bootstrap value, or null when neither exists. */
export function getPublicSettingsStore(): PublicSettings | null {
  if (current) return current;
  if (typeof window !== "undefined") {
    return window.__REQUO_PUBLIC_SETTINGS__ ?? null;
  }
  return null;
}

export function getPublicSettings(): PublicSettings {
  return getPublicSettingsStore() ?? DEFAULT_PUBLIC_SETTINGS;
}
