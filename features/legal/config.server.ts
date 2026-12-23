import "server-only";

import { getIdentity } from "@/lib/config/identity";
import type { LegalConfig } from "./config";

/** Resolve legal/brand identity from the runtime config loader (server-only). */
export function getRuntimeLegalConfig(): LegalConfig {
  const identity = getIdentity();
  return {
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
  };
}
