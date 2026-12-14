/** Quote send channels, message templates, mailto builders, and template application. */

import { getDefaultContactChannel } from "@/lib/contact-method";

import type { QuoteSendChannel } from "@/features/quotes/types";

export const quoteSendChannelLabels: Record<QuoteSendChannel, string> = {
  email: "Email",
  sms: "SMS",
  whatsapp: "WhatsApp",
  messenger: "Messenger",
  instagram: "Instagram",
  phone: "Phone",
  other: "Other",
};

export function getDefaultSendChannel(contactMethod: string): QuoteSendChannel {
  return getDefaultContactChannel(contactMethod);
}

/* ---------------------------------------------------------------------------
 * Message templates
 * --------------------------------------------------------------------------- */

type MessageTemplateInput = {
  customerName: string;
  businessName: string;
  quoteLink: string;
};

export function generateQuoteChatMessage(input: MessageTemplateInput) {
  return `Hi ${input.customerName}, here's your quote from ${input.businessName}: ${input.quoteLink}`;
}

export function generateQuoteSmsMessage(input: MessageTemplateInput) {
  return `Hi ${input.customerName}, your quote from ${input.businessName} is ready: ${input.quoteLink}`;
}

export function generateQuoteEmailSubject(businessName: string) {
  return `Your quote from ${businessName}`;
}

export function generateQuoteEmailBody(input: MessageTemplateInput) {
  return `Hi ${input.customerName},

Here's your quote from ${input.businessName}:

${input.quoteLink}

Please review it when you have time. Let us know if you have any questions.

Thanks,
${input.businessName}`;
}

export function generateQuoteFollowUpMessage(input: MessageTemplateInput) {
  return `Hi ${input.customerName}, just following up on the quote we sent: ${input.quoteLink}

Let us know if you have any questions.`;
}

export function getChannelMessage(
  channel: QuoteSendChannel,
  input: MessageTemplateInput,
) {
  switch (channel) {
    case "email":
      return generateQuoteEmailBody(input);
    case "sms":
      return generateQuoteSmsMessage(input);
    case "whatsapp":
    case "messenger":
    case "instagram":
      return generateQuoteChatMessage(input);
    case "phone":
    case "other":
    default:
      return generateQuoteChatMessage(input);
  }
}

export function buildMailtoUrl(input: {
  to: string;
  subject: string;
  body: string;
}) {
  const params = new URLSearchParams();

  params.set("subject", input.subject);
  params.set("body", input.body);

  return `mailto:${encodeURIComponent(input.to)}?${params.toString()}`;
}

/* ---------------------------------------------------------------------------
 * Quote template utilities
 * --------------------------------------------------------------------------- */

export type QuoteTemplateData = {
  title: string;
  notes: string | null;
  terms: string | null;
  validityDays: number;
  items: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPriceInCents: number;
  }>;
};

export type QuoteBusinessDefaults = {
  defaultQuoteNotes?: string | null;
  defaultQuoteTerms?: string | null;
  defaultQuoteValidityDays?: number;
};

/**
 * Transforms a quote library template entry into data ready
 * to apply to the quote editor form state.
 *
 * When a template field (notes, terms) is null/empty, falls through
 * to the business default instead of clearing the field.
 */
export function applyTemplateToQuoteForm(
  template: QuoteTemplateData,
  businessDefaults?: QuoteBusinessDefaults,
): {
  title: string;
  notes: string;
  terms: string;
  validUntil: string;
  items: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPriceInCents: number;
    lineTotalInCents: number;
  }>;
} {
  const validUntil = new Date(
    Date.now() + template.validityDays * 24 * 60 * 60 * 1000,
  );

  return {
    title: template.title,
    notes: template.notes?.trim() || businessDefaults?.defaultQuoteNotes?.trim() || "",
    terms: template.terms?.trim() || businessDefaults?.defaultQuoteTerms?.trim() || "",
    validUntil: validUntil.toISOString().slice(0, 10),
    items: template.items.map((item) => ({
      id: item.id,
      description: item.description,
      quantity: item.quantity,
      unitPriceInCents: item.unitPriceInCents,
      lineTotalInCents: item.quantity * item.unitPriceInCents,
    })),
  };
}
