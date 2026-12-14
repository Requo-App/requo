"use client";

/** Shared types for the send-quote dialog and its step sections. */

import type {
  QuoteSendActionState,
  QuoteStatus,
} from "@/features/quotes/types";
import {
  type FollowUpCreateActionState,
} from "@/features/follow-ups/types";
import type { QuoteScopeBlock } from "@/features/quotes/components/quote-scope-list";
import type { PublicQuotePaymentSchedule } from "@/features/quotes/types";

export type QuotePreviewItem = {
  id: string;
  description: string;
  quantity: number;
  unitPriceInCents: number;
  lineTotalInCents: number;
};

export type QuoteSummaryForSend = {
  quoteNumber: string;
  title: string;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  totalInCents: number;
  currency: string;
  validUntil: string;
  status: QuoteStatus;
  publicViewedAt?: Date | null;
};

export type SendQuoteDialogProps = {
  sendAction: (
    state: QuoteSendActionState,
    formData: FormData,
  ) => Promise<QuoteSendActionState>;
  logEventAction: (
    eventType: string,
    channel?: string,
  ) => Promise<{ error?: string }>;
  createFollowUpAction?: (
    state: FollowUpCreateActionState,
    formData: FormData,
  ) => Promise<FollowUpCreateActionState>;
  quote: QuoteSummaryForSend;
  customerQuoteUrl: string | null;
  businessName: string;
  isRequoEmailAvailable: boolean;
  pdfExportHref?: string;
  disabled?: boolean;
  /**
   * Whether auto follow-up is available (plan-gated and under the plan's
   * active-sequence cap). When false, the auto follow-up toggle is hidden.
   */
  canAutoFollowUp?: boolean;
  /**
   * Optional explanation shown in place of the auto follow-up toggle when it
   * is unavailable for a reason the owner can act on (e.g. cap reached).
   */
  autoFollowUpUnavailableNote?: string;
  /**
   * Number of line items that still need a price (unit price <= 0).
   * When > 0 the dialog shows a warning and blocks the send buttons.
   */
  unpricedItemCount?: number;
  /**
   * Whether the quote's AI readiness requires the owner to confirm
   * suggested/unconfirmed pricing before the quote can be sent.
   */
  needsAiConfirmation?: boolean;
  /**
   * Server action recording the owner's explicit pricing acknowledgement.
   * Unlocks sending when `needsAiConfirmation` is true.
   */
  acknowledgeAction?: (
    prevState: QuoteSendActionState,
    formData: FormData,
  ) => Promise<QuoteSendActionState>;
  /**
   * Data for the quote preview panel. When provided, a "Preview" toggle
   * is shown in the dialog header allowing the owner to see what the
   * customer will see before sending.
   */
  previewData?: {
    businessName: string;
    businessLogoStoragePath: string | null;
    businessSlug: string;
    quoteNumber: string;
    title: string;
    customerName: string;
    customerEmail: string | null;
    currency: string;
    validUntil: string;
    notes: string | null;
    terms: string | null;
    items: QuotePreviewItem[];
    scopeBlocks: QuoteScopeBlock[];
    paymentSchedule: PublicQuotePaymentSchedule | null;
    subtotalInCents: number;
    discountInCents: number;
    taxInCents: number;
    taxLabel: string | null;
    totalInCents: number;
    version: number;
    showWatermark: boolean;
  };
  /**
   * Href to the full-page quote preview route. When provided, the "Preview"
   * button opens the full-page preview in a new tab instead of the inline panel.
   */
  previewHref?: string;
  /**
   * Collapse the trigger to an icon-only navbar button below `lg`
   * (list-page header treatment). Only set for header instances portaled
   * via `MobileHeaderSlot` — body instances keep their full label.
   */
  compactOnMobile?: boolean;
};
