/** Email template types: legacy V1 shapes, merge values, block/style types, and V2 configs. */

export type QuoteEmailTemplateConfig = {
  subject?: string | null;
  greeting?: string | null;
  introText?: string | null;
  ctaLabel?: string | null;
  closingText?: string | null;
};

// ---------------------------------------------------------------------------
// Merge-tag variables available to business owners
// ---------------------------------------------------------------------------

export const quoteEmailMergeTags = [
  { tag: "{{businessName}}", label: "Business name" },
  { tag: "{{customerName}}", label: "Customer name" },
  { tag: "{{quoteNumber}}", label: "Quote number" },
  { tag: "{{quoteTitle}}", label: "Quote title" },
] as const;

export type QuoteEmailMergeValues = {
  businessName: string;
  customerName: string;
  quoteNumber: string;
  quoteTitle: string;
};

// ---------------------------------------------------------------------------
// Sample merge values (for live preview in the settings UI)
// ---------------------------------------------------------------------------

export const quoteEmailSampleMergeValues: QuoteEmailMergeValues = {
  businessName: "Northline Home Services",
  customerName: "Alex Rivera",
  quoteNumber: "Q-2026-0042",
  quoteTitle: "Kitchen renovation",
};

export const invoiceEmailMergeTags = [
  { tag: "{{businessName}}", label: "Business name" },
  { tag: "{{customerName}}", label: "Customer name" },
  { tag: "{{invoiceNumber}}", label: "Invoice number" },
  { tag: "{{invoiceTitle}}", label: "Invoice title" },
  { tag: "{{balanceDue}}", label: "Balance due" },
  { tag: "{{dueDate}}", label: "Due date" },
  { tag: "{{totalAmount}}", label: "Total amount" },
] as const;

export type InvoiceEmailMergeValues = {
  businessName: string;
  customerName: string;
  invoiceNumber: string;
  invoiceTitle: string;
  balanceDue: string;
  dueDate: string;
  totalAmount: string;
};

/** Formats sample money for template previews in the business currency. */
export function formatEmailTemplateSampleMoney(
  cents: number,
  currency: string,
): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).format(cents / 100);
  } catch {
    return `$${(cents / 100).toFixed(2)}`;
  }
}

/**
 * Sample merge values personalized to the business being edited, so the
 * canvas preview reads as the owner's own email instead of the generic
 * demo business/currency the constants above carry.
 */
export function getQuoteEmailSampleMergeValues(
  businessName?: string | null,
): QuoteEmailMergeValues {
  const trimmed = businessName?.trim();
  return trimmed
    ? { ...quoteEmailSampleMergeValues, businessName: trimmed }
    : quoteEmailSampleMergeValues;
}

export function getInvoiceEmailSampleMergeValues(
  businessName: string | null | undefined,
  currency: string,
): InvoiceEmailMergeValues {
  const trimmed = businessName?.trim();
  return {
    ...invoiceEmailSampleMergeValues,
    businessName: trimmed || invoiceEmailSampleMergeValues.businessName,
    balanceDue: formatEmailTemplateSampleMoney(125_000, currency),
    totalAmount: formatEmailTemplateSampleMoney(250_000, currency),
  };
}

/** Sample line items for template previews (amounts in cents). */
export const emailTemplateSampleItems: Array<{
  description: string;
  quantity: number;
  totalInCents: number;
}> = [
  { description: "Kitchen cabinet refacing", quantity: 1, totalInCents: 180_000 },
  { description: "Quartz countertop install", quantity: 1, totalInCents: 70_000 },
];

/**
 * Sample line items matched to the business type, so the canvas preview
 * reads like the owner's own work instead of a generic kitchen remodel.
 * Totals stay at the same 180k/70k split as the generic set.
 */
export function getEmailTemplateSampleItemsForBusinessType(
  businessType: string | null | undefined,
): Array<{ description: string; quantity: number; totalInCents: number }> {
  switch (businessType) {
    case "contractor_home_improvement":
    case "repair_services":
      return [
        { description: "Aircon general cleaning (per unit)", quantity: 1, totalInCents: 180_000 },
        { description: "Plumbing repair callout", quantity: 1, totalInCents: 70_000 },
      ];
    case "print_signage":
    case "fabrication_custom_build":
      return [
        { description: "Tarpaulin printing (per sq ft)", quantity: 1, totalInCents: 180_000 },
        { description: "Sticker label printing (per sheet)", quantity: 1, totalInCents: 70_000 },
      ];
    default:
      return emailTemplateSampleItems;
  }
}

export const invoiceEmailSampleMergeValues: InvoiceEmailMergeValues = {
  businessName: "Northline Home Services",
  customerName: "Alex Rivera",
  invoiceNumber: "INV-2026-0018",
  invoiceTitle: "Kitchen renovation — final invoice",
  balanceDue: "$1,250.00",
  dueDate: "Jun 30, 2026",
  totalAmount: "$2,500.00",
};


export type EmailTemplateKind = "quote" | "invoice" | "follow-up";

export type EmailBlockType =
  | "greeting"
  | "intro"
  | "text"
  | "cta"
  | "summary"
  | "line-items"
  | "totals"
  | "notes"
  | "payment-terms"
  | "signature"
  | "closing"
  | "divider"
  | "spacer";

export const emailBlockTypes: readonly EmailBlockType[] = [
  "greeting",
  "intro",
  "text",
  "cta",
  "summary",
  "line-items",
  "totals",
  "notes",
  "payment-terms",
  "signature",
  "closing",
  "divider",
  "spacer",
] as const;

/** Blocks that exist at most once per template. Cannot be added or deleted. */
export const singletonEmailBlockTypes: readonly EmailBlockType[] = [
  "greeting",
  "intro",
  "summary",
  "line-items",
  "totals",
  "notes",
  "payment-terms",
  "signature",
  "closing",
  "cta",
] as const;

/** Blocks the palette may add. Repeatable and deletable. */

export type BlockAlign = "left" | "center" | "right";
export type BlockFontSize = "sm" | "md" | "lg";
export type BlockTextColor = "default" | "muted";
export type BlockSpacing = "compact" | "comfortable" | "spacious";

export type BlockStyle = {
  align?: BlockAlign;
  fontSize?: BlockFontSize;
  textColor?: BlockTextColor | string;
  buttonColor?: string;
  buttonTextColor?: string;
  spacing?: BlockSpacing;
};

export type EmailTemplateBlock = {
  id: string;
  type: EmailBlockType;
  content?: string;
  visible?: boolean;
  style?: BlockStyle;
};

export type QuoteEmailTemplateConfigV2 = {
  version: 2;
  subject: string;
  blocks: EmailTemplateBlock[];
};

export type InvoiceEmailTemplateConfigV2 = {
  version: 2;
  subject: string;
  blocks: EmailTemplateBlock[];
};

export type QuoteFollowUpTemplateConfigV2 = {
  version: 2;
  subject: string;
  blocks: EmailTemplateBlock[];
};

/** Raw persisted shape: null (never customized), legacy V1, or V2. */
export type QuoteEmailTemplateStored =
  | QuoteEmailTemplateConfig
  | QuoteEmailTemplateConfigV2
  | null
  | undefined;

export type InvoiceEmailTemplateStored =
  | InvoiceEmailTemplateConfigV2
  | null
  | undefined;

export type QuoteFollowUpTemplateStored =
  | QuoteFollowUpTemplateConfigV2
  | null
  | undefined;

