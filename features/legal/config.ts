/**
 * Legal identity used by legal pages and shared error/administrative UI.
 *
 * Some importers are Client Components (for example `error-state.tsx`) and the
 * admin forbidden proxy, so this module stays edge/client-safe: it reads the
 * deployment environment directly instead of importing the server-only config
 * loader. Server-rendered metadata, email senders, and `security.txt` use
 * `lib/config/identity` so mounted config-file overrides apply there.
 */
function envValue(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return value || fallback;
}

export const legalConfig = {
  companyName: envValue("REQUO_COMPANY_NAME", "Requo"),
  productName: envValue("REQUO_PRODUCT_NAME", "Requo"),
  supportEmail: envValue("REQUO_SUPPORT_EMAIL", "support@requo.app"),
  privacyEmail: envValue("REQUO_PRIVACY_EMAIL", "privacy@requo.app"),
  domain: envValue("REQUO_DOMAIN", "https://requo.app"),
  address: envValue("REQUO_LEGAL_ADDRESS", "Lucena City, Quezon, Philippines"),
  country: envValue("REQUO_LEGAL_COUNTRY", "Philippines"),
  effectiveDate: envValue("REQUO_LEGAL_EFFECTIVE_DATE", "October 28, 2026"),
  hostingProvider: envValue("REQUO_HOSTING_PROVIDER", "Vercel"),
  storageProvider: envValue("REQUO_STORAGE_PROVIDER", "Supabase"),
  paymentProvider: envValue("REQUO_PAYMENT_PROVIDER", "Polar"),
  qrPaymentProvider: envValue("REQUO_QR_PAYMENT_PROVIDER", "PayMongo"),
  qrPaymentCountry: envValue("REQUO_QR_PAYMENT_COUNTRY", "the Philippines"),
  governingLaw: envValue(
    "REQUO_GOVERNING_LAW",
    "The laws of the Republic of the Philippines",
  ),
  venue: envValue(
    "REQUO_VENUE",
    "the proper courts of Lucena City, Quezon, Philippines",
  ),
  legalMode: envValue("REQUO_LEGAL_MODE", "requo") as
    | "requo"
    | "generic"
    | "external",
  externalLegalUrls: {
    terms: process.env.REQUO_TERMS_URL?.trim() || null,
    privacy: process.env.REQUO_PRIVACY_URL?.trim() || null,
    dpa: process.env.REQUO_DPA_URL?.trim() || null,
    security: process.env.REQUO_SECURITY_URL?.trim() || null,
  },
} as const;
