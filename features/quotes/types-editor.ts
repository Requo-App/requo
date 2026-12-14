/** Quote editor types: line-item values, AI review, editor/library form state. */

import type {
  AiQuoteDraftItem,
  AiQuoteProductStatus,
} from "@/features/quote-drafting/types";

import type { QuoteLibraryEntryKind } from "./types-constants";

export type QuoteEditorLineItemValue = {
  id: string;
  description: string;
  quantity: string;
  unitPrice: string;
  /**
   * Optional AI review metadata. Populated when the editor was hydrated from
   * an AI-generated draft. Cleared once the owner edits the price.
   */
  aiReview?: AiQuoteLineItemReview;
  /**
   * Grounded pricing state carried through saves. `owner_set` when the owner
   * edited a generated line item — the server never accepts any other value
   * from the model or the client as authoritative for a changed line.
   */
  aiProductStatus?: AiQuoteProductStatus;
  /** Quote library entry/item behind a generated price (null once owner-edited). */
  aiProductLibraryEntryId?: string | null;
  aiProductLibraryItemId?: string | null;
  /** Grounded pricing evidence set by server-side hydration/verification. */
  aiEvidence?: AiQuoteDraftItem["aiEvidence"] | null;
};

/**
 * AI review metadata attached to an editor line item. Mirrors the AI draft
 * line item shape but lives on the editor row so the UI can surface a per-row
 * badge and the send guard can block delivery while items still need pricing.
 */
export type AiQuoteLineItemReview = {
  name: string;
  pricingSource:
    | "pricing_library_block"
    | "pricing_library_package"
    | "past_quote"
    | "business_memory"
    | "owner_brief"
    | "none";
  pricingSourceLabel: string | null;
  confidence: "high" | "medium" | "low";
  reviewStatus: "matched" | "calculated" | "needs_review" | "no_pricing_found";
  reason: string;
};

export type QuoteEditorValues = {
  title: string;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  notes: string;
  terms: string;
  validUntil: string;
  discount: string;
  discountType: "amount" | "percentage";
  tax: string;
  taxType: "amount" | "percentage";
  taxLabel: string;
  items: QuoteEditorLineItemValue[];
};

export type QuoteEditorFieldName =
  | "title"
  | "customerName"
  | "customerEmail"
  | "customerContactMethod"
  | "customerContactHandle"
  | "notes"
  | "terms"
  | "validUntil"
  | "discount"
  | "tax"
  | "items";

export type QuoteEditorFieldErrors = Partial<
  Record<QuoteEditorFieldName, string[] | undefined>
>;

export type QuoteEditorActionState = {
  error?: string;
  success?: string;
  fieldErrors?: QuoteEditorFieldErrors;
};

export type QuoteLibraryEditorValues = {
  kind: QuoteLibraryEntryKind;
  name: string;
  description: string;
  title?: string;
  notes?: string;
  terms?: string;
  validityDays?: string;
  items: QuoteEditorLineItemValue[];
};

export type QuoteLibraryFieldName = "kind" | "name" | "description" | "title" | "notes" | "terms" | "validityDays" | "items";

export type QuoteLibraryFieldErrors = Partial<
  Record<QuoteLibraryFieldName, string[] | undefined>
>;

export type QuoteLibraryActionState = {
  error?: string;
  success?: string;
  fieldErrors?: QuoteLibraryFieldErrors;
};

export type QuoteLibraryDeleteActionState = {
  error?: string;
  success?: boolean;
};

export type QuoteRecordActionState = {
  error?: string;
  success?: string;
};

export type QuoteCompletionActionState = {
  error?: string;
  success?: string;
};

export type QuoteSendActionState = {
  error?: string;
  success?: string;
};

export type QuoteBulkActionState = {
  success?: string;
  error?: string;
  affected?: number;
  skipped?: number;
};
