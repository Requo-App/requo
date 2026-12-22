/**
 * Block-based quote email template configuration (V2).
 *
 * The builder configures the email by adding, removing, hiding, editing, and
 * dragging predefined blocks. No rich text, HTML editing, or arbitrary CSS.
 * Merge tags use `{{variableName}}` syntax and are replaced at render time.
 */

// ---------------------------------------------------------------------------

export {
  EMAIL_TEMPLATE_KIND_DESCRIPTIONS,
  EMAIL_TEMPLATE_KIND_LABELS,
  EMAIL_TEMPLATE_KINDS,
} from "./email-templates-catalogues";
export {
  DEFAULT_EMAIL_BLOCK_ORDER,
  DEFAULT_EMAIL_SUBJECT,
  DEFAULT_FOLLOW_UP_BLOCK_ORDER,
  DEFAULT_FOLLOW_UP_EMAIL_SUBJECT,
  DEFAULT_INVOICE_BLOCK_ORDER,
  DEFAULT_INVOICE_EMAIL_SUBJECT,
  MAX_EMAIL_TEMPLATE_BLOCKS,
  createEmailBlockId,
  defaultEmailBlocks,
  defaultInvoiceEmailTemplate,
  defaultQuoteEmailTemplate,
  defaultQuoteFollowUpTemplate,
  getDefaultContentForBlockType,
  getMergeTagsForKind,
  isSingletonEmailBlockType,
  replaceInvoiceMergeTags,
  replaceMergeTags,
} from "./email-templates-defaults";
export {
  migrateLegacyConfigToBlocks,
  normalizeEmailTemplateForKind,
  normalizeInvoiceEmailTemplate,
  normalizeQuoteEmailTemplate,
  normalizeQuoteFollowUpTemplate,
} from "./email-templates-normalize";
export type {
  BlockAlign,
  BlockFontSize,
  BlockSpacing,
  BlockStyle,
  BlockTextColor,
  EmailBlockType,
  EmailTemplateBlock,
  EmailTemplateKind,
  InvoiceEmailMergeValues,
  InvoiceEmailTemplateConfigV2,
  InvoiceEmailTemplateStored,
  QuoteEmailMergeValues,
  QuoteEmailTemplateConfig,
  QuoteEmailTemplateConfigV2,
  QuoteEmailTemplateStored,
  QuoteFollowUpTemplateConfigV2,
  QuoteFollowUpTemplateStored,
} from "./email-templates-types";
export {
  emailBlockTypes,
  emailTemplateSampleItems,
  formatEmailTemplateSampleMoney,
  getEmailTemplateSampleItemsForBusinessType,
  getInvoiceEmailSampleMergeValues,
  getQuoteEmailSampleMergeValues,
  invoiceEmailMergeTags,
  invoiceEmailSampleMergeValues,
  quoteEmailMergeTags,
  quoteEmailSampleMergeValues,
  singletonEmailBlockTypes,
} from "./email-templates-types";
