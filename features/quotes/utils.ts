
import type {
  AiQuoteMissingInfoItem,
  AiQuoteProductStatus,
  AiQuoteReadiness,
} from "@/features/quote-drafting/types";
import { getTodayUtcDateString } from "@/lib/calendar";

export { getTodayUtcDateString };

/**
 * Server-side readiness for a quote that carries AI pricing provenance.
 *
 * The readiness string is never taken from the browser. It is recomputed from
 * the provenance the hydration step attached to each line, so the
 * "suggested pricing needs your confirmation" gate cannot be cleared by
 * editing the form or by posting a hand-crafted payload.
 *
 * A quote with no AI provenance at all is not an AI-drafted quote, so it
 * returns `null` and never blocks delivery.
 */
export function computeQuoteAiReadiness(input: {
  items: Array<{
    aiProductStatus?: AiQuoteProductStatus | null;
    aiEvidence?: { matchType?: "exact" | "suggested" | "none" | null } | null;
  }>;
  missingInfo?: AiQuoteMissingInfoItem[] | null;
}): AiQuoteReadiness | null {
  const { items, missingInfo } = input;

  const hasProvenance = items.some(
    (item) => item.aiProductStatus != null || item.aiEvidence != null,
  );

  if (!hasProvenance) {
    return null;
  }

  const hasUnpriced = items.some(
    (item) =>
      item.aiProductStatus === "unpriced" ||
      (item.aiProductStatus == null && item.aiEvidence?.matchType === "none"),
  );
  const hasSuggested = items.some(
    (item) =>
      item.aiProductStatus === "suggested" ||
      item.aiEvidence?.matchType === "suggested",
  );
  const hasCriticalQuestions =
    missingInfo?.some((item) => item.critical === true) ?? false;

  if (hasUnpriced) {
    return "scope_only";
  }

  if (hasSuggested || hasCriticalQuestions) {
    return "needs_confirmation";
  }

  return "ready";
}

export {
  getQuoteLibraryEntryKindLabel,
  getQuoteReminderLabel,
  getQuoteStatusLabel,
  quoteLibraryEntryKindLabels,
  quoteRecordStateIcons,
  quoteRecordStateLabels,
  quoteRecordStateTones,
  quoteReminderLabels,
  quoteReminderTones,
  quoteStatusIcons,
  quoteStatusLabels,
  quoteStatusTones,
} from "./utils-catalogues";
export {
  QUOTE_PUBLIC_TOKEN_LENGTH,
  calculateQuoteDiscountAndTax,
  calculateQuoteEditorTotals,
  centsToMoneyInput,
  createQuoteEditorLineItem,
  createQuoteEditorLineItemFromLibraryItem,
  createQuoteEditorLineItemValue,
  createQuotePublicToken,
  formatQuoteDate,
  formatQuoteDateTime,
  formatQuoteMoney,
  getPublicQuoteUrl,
  isQuoteEditorLineItemBlank,
  parseCurrencyInputToCents,
  parseQuoteMoneyAmountToCents,
  parseQuoteMoneyPercentage,
} from "./utils-money";
export {
  buildQuoteTitleFromInquiry,
  getDefaultQuoteValidityDate,
  getFutureUtcDateString,
  getQuoteEditorInitialValuesFromDetail,
  getQuoteEditorInitialValuesFromInquiry,
  getQuoteReminderKinds,
  isQuotePastValidityDate,
} from "./utils-editor";
export {
  applyTemplateToQuoteForm,
  buildMailtoUrl,
  generateQuoteChatMessage,
  generateQuoteEmailBody,
  generateQuoteEmailSubject,
  generateQuoteFollowUpMessage,
  generateQuoteSmsMessage,
  getChannelMessage,
  getDefaultSendChannel,
  quoteSendChannelLabels,
} from "./utils-messages";
export { toPublicQuoteView } from "./utils-public";
export type {
  QuoteBusinessDefaults,
  QuoteTemplateData,
} from "./utils-messages";
