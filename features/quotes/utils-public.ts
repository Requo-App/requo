/** Public quote view mapping for customer-facing renderers. */

import type {
  DashboardQuoteDetailCore,
  DashboardQuoteItem,
  PublicQuoteView,
} from "@/features/quotes/types";
import type { PlanTier } from "@/lib/plans/plans";

/**
 * Map a dashboard quote row to the PublicQuoteView shape the customer-facing
 * renderers expect. Single home for the mapping previously copied into the
 * quote detail header region and the quote preview page.
 */
export function toPublicQuoteView({
  quote,
  business,
  businessContactEmail,
  token,
  publicViewedAt,
  items,
  scopeBlocks,
  paymentSchedule,
}: {
  quote: DashboardQuoteDetailCore;
  business: {
    id: string;
    name: string;
    slug: string;
    plan: PlanTier;
    logoStoragePath: string | null;
  };
  businessContactEmail: string | null;
  token: string;
  publicViewedAt: Date | null;
  items: DashboardQuoteItem[];
  scopeBlocks: PublicQuoteView["scopeBlocks"];
  paymentSchedule: PublicQuoteView["paymentSchedule"];
}): PublicQuoteView {
  return {
    id: quote.id,
    businessId: business.id,
    token,
    quoteNumber: quote.quoteNumber,
    title: quote.title,
    businessName: business.name,
    businessSlug: business.slug,
    businessPlan: business.plan,
    businessShortDescription: null,
    businessContactEmail,
    businessLogoStoragePath: business.logoStoragePath,
    customerName: quote.customerName,
    customerEmail: quote.customerEmail ?? null,
    customerContactMethod: quote.customerContactMethod ?? "",
    customerContactHandle: quote.customerContactHandle ?? "",
    currency: quote.currency,
    notes: quote.notes ?? null,
    terms: quote.terms ?? null,
    validUntil: quote.validUntil,
    version: quote.version,
    status: quote.status,
    subtotalInCents: quote.subtotalInCents,
    discountInCents: quote.discountInCents,
    taxInCents: quote.taxInCents,
    taxLabel: quote.taxLabel ?? null,
    totalInCents: quote.totalInCents,
    sentAt: quote.sentAt ?? null,
    acceptedAt: quote.acceptedAt ?? null,
    publicViewedAt,
    customerRespondedAt: quote.customerRespondedAt ?? null,
    customerResponseMessage: quote.customerResponseMessage ?? null,
    items,
    scopeBlocks,
    paymentSchedule,
  };
}

