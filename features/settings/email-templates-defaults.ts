/** Default subjects, block content, block order, default templates, and merge-tag replacement. */
import {
  invoiceEmailMergeTags,
  quoteEmailMergeTags,
  singletonEmailBlockTypes,
  type EmailBlockType,
  type EmailTemplateBlock,
  type EmailTemplateKind,
  type InvoiceEmailMergeValues,
  type InvoiceEmailTemplateConfigV2,
  type QuoteEmailMergeValues,
  type QuoteEmailTemplateConfigV2,
  type QuoteFollowUpTemplateConfigV2,
} from "./email-templates-types";

export const MAX_EMAIL_TEMPLATE_BLOCKS = 20;

export const DEFAULT_EMAIL_SUBJECT = "{{quoteNumber}} from {{businessName}}";
export const DEFAULT_INVOICE_EMAIL_SUBJECT =
  "Invoice {{invoiceNumber}} from {{businessName}} — due {{dueDate}}";
export const DEFAULT_FOLLOW_UP_EMAIL_SUBJECT =
  "Following up: {{quoteNumber}} from {{businessName}}";

export const DEFAULT_BLOCK_CONTENT: Record<EmailBlockType, string> = {
  greeting: "Hi {{customerName}},",
  intro: "{{businessName}} prepared a quote for you.",
  text: "",
  cta: "Review quote online",
  summary: "",
  "line-items": "",
  totals: "",
  notes: "",
  "payment-terms": "",
  signature: "",
  closing: "Reply to this email if you have any questions.",
  divider: "",
  spacer: "",
};

const DEFAULT_INVOICE_BLOCK_CONTENT: Record<EmailBlockType, string> = {
  greeting: "Hi {{customerName}},",
  intro: "{{businessName}} sent you invoice {{invoiceNumber}} for {{totalAmount}}, due {{dueDate}}.",
  text: "",
  cta: "Reply about this invoice",
  summary: "",
  "line-items": "",
  totals: "",
  notes: "",
  "payment-terms": "",
  signature: "",
  closing: "Reply to this email if anything looks off — we're happy to help.",
  divider: "",
  spacer: "",
};

const DEFAULT_FOLLOW_UP_BLOCK_CONTENT: Record<EmailBlockType, string> = {
  greeting: "Hi {{customerName}},",
  intro: 'Just following up on the quote we sent for "{{quoteTitle}}". We wanted to make sure it reached you and see if you have any questions.',
  text: "",
  cta: "View quote",
  summary: "",
  "line-items": "",
  totals: "",
  notes: "",
  "payment-terms": "",
  signature: "",
  closing: "Best regards,\n{{businessName}}",
  divider: "",
  spacer: "",
};

export function getDefaultContentForBlockType(
  type: EmailBlockType,
  kind: EmailTemplateKind = "quote",
): string {
  const record =
    kind === "invoice"
      ? DEFAULT_INVOICE_BLOCK_CONTENT
      : kind === "follow-up"
        ? DEFAULT_FOLLOW_UP_BLOCK_CONTENT
        : DEFAULT_BLOCK_CONTENT;
  // Own-property lookup: runtime strings like "constructor" must not
  // resolve through the prototype chain to inherited values. The typeof
  // guard also keeps non-string runtime keys (e.g. null-prototype objects,
  // which throw during hasOwn key coercion) from leaking TypeErrors.
  return typeof type === "string" && Object.hasOwn(record, type)
    ? (record[type] ?? "")
    : "";
}

export const DEFAULT_EMAIL_BLOCK_ORDER: readonly EmailBlockType[] = [
  "greeting",
  "intro",
  "summary",
  "line-items",
  "totals",
  "cta",
  "notes",
  "signature",
  "closing",
] as const;

export const DEFAULT_INVOICE_BLOCK_ORDER: readonly EmailBlockType[] = [
  "greeting",
  "intro",
  "summary",
  "line-items",
  "totals",
  "payment-terms",
  "notes",
  "signature",
  "closing",
] as const;

export const DEFAULT_FOLLOW_UP_BLOCK_ORDER: readonly EmailBlockType[] = [
  "greeting",
  "intro",
  "cta",
  "signature",
  "closing",
] as const;

export function createEmailBlockId(prefix = "blk"): string {
  const random = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `${prefix}_${time}${random}`;
}

export function isSingletonEmailBlockType(
  type: EmailBlockType,
): boolean {
  return (singletonEmailBlockTypes as readonly string[]).includes(type);
}

export function makeSingletonBlock(
  type: EmailBlockType,
  kind: EmailTemplateKind = "quote",
): EmailTemplateBlock {
  return {
    id: type,
    type,
    content: getDefaultContentForBlockType(type, kind) || undefined,
    visible: true,
  };
}

/**
 * Fresh default blocks for a new template. Singleton ids are stable
 * (id === type) so reorder operations keep identity.
 */
export function defaultEmailBlocks(
  kind: EmailTemplateKind = "quote",
): EmailTemplateBlock[] {
  const order =
    kind === "invoice"
      ? DEFAULT_INVOICE_BLOCK_ORDER
      : kind === "follow-up"
        ? DEFAULT_FOLLOW_UP_BLOCK_ORDER
        : DEFAULT_EMAIL_BLOCK_ORDER;
  return order.map((type) => makeSingletonBlock(type, kind));
}

export function defaultQuoteEmailTemplate(): QuoteEmailTemplateConfigV2 {
  return {
    version: 2,
    subject: DEFAULT_EMAIL_SUBJECT,
    blocks: defaultEmailBlocks("quote"),
  };
}

export function defaultInvoiceEmailTemplate(): InvoiceEmailTemplateConfigV2 {
  return {
    version: 2,
    subject: DEFAULT_INVOICE_EMAIL_SUBJECT,
    blocks: defaultEmailBlocks("invoice"),
  };
}

export function defaultQuoteFollowUpTemplate(): QuoteFollowUpTemplateConfigV2 {
  return {
    version: 2,
    subject: DEFAULT_FOLLOW_UP_EMAIL_SUBJECT,
    blocks: defaultEmailBlocks("follow-up"),
  };
}

export function getMergeTagsForKind(kind: EmailTemplateKind) {
  if (kind === "invoice") return invoiceEmailMergeTags;
  return quoteEmailMergeTags;
}

// ---------------------------------------------------------------------------
// Merge-tag replacement (shared by preview + production renderer)
// ---------------------------------------------------------------------------

export function replaceMergeTags(
  template: string,
  values: QuoteEmailMergeValues,
): string {
  return template
    .replace(/\{\{businessName\}\}/g, values.businessName)
    .replace(/\{\{customerName\}\}/g, values.customerName)
    .replace(/\{\{quoteNumber\}\}/g, values.quoteNumber)
    .replace(/\{\{quoteTitle\}\}/g, values.quoteTitle);
}

export function replaceInvoiceMergeTags(
  template: string,
  values: InvoiceEmailMergeValues,
): string {
  return template
    .replace(/\{\{businessName\}\}/g, values.businessName)
    .replace(/\{\{customerName\}\}/g, values.customerName)
    .replace(/\{\{invoiceNumber\}\}/g, values.invoiceNumber)
    .replace(/\{\{invoiceTitle\}\}/g, values.invoiceTitle)
    .replace(/\{\{balanceDue\}\}/g, values.balanceDue)
    .replace(/\{\{dueDate\}\}/g, values.dueDate)
    .replace(/\{\{totalAmount\}\}/g, values.totalAmount);
}

