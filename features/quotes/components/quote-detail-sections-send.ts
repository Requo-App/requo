/**
 * Send-dialog context and helpers for the quote detail page: the
 * auto-follow-up plan gate and the send-dialog props builder.
 *
 * Extracted from `quote-detail-sections.tsx`, which remains the public
 * entry point and re-exports the public surface.
 */
import { getBusinessQuoteExportPath } from "@/features/businesses/routes";
import type { QuotePreview } from "@/features/quotes/components/quote-preview";
import type { SendQuoteDialog } from "@/features/quotes/components/send-quote-dialog";
import type {
  DashboardQuoteDetailCore,
} from "@/features/quotes/types";
import { hasFeatureAccess } from "@/lib/plans/entitlements";
import { getActiveAutoFollowUpCount } from "@/lib/plans/usage";
import { getUsageLimit } from "@/lib/plans/usage-limits";
import { isEmailConfigured } from "@/lib/env";

export type SendDialogContext = {
  businessId: string;
  businessName: string;
  businessPlan: Parameters<typeof hasFeatureAccess>[0];
  businessSlug: string;
  businessLogoStoragePath: string | null;
  customerQuoteUrl: string | null;
  needsAiConfirmation: boolean;
  acknowledgeAction?: React.ComponentProps<typeof SendQuoteDialog>["acknowledgeAction"];
  quote: DashboardQuoteDetailCore;
  sendAction: React.ComponentProps<typeof SendQuoteDialog>["sendAction"];
  logEventAction: React.ComponentProps<typeof SendQuoteDialog>["logEventAction"];
  createFollowUpAction: React.ComponentProps<typeof SendQuoteDialog>["createFollowUpAction"];
  previewHref: string;
};

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Plan gate + in-flight count for auto follow-up, shared by the send dialog
 * and the follow-up panel regions.
 */
// (see resolveAutoFollowUpGate below)
export async function resolveAutoFollowUpGate(
  businessId: string,
  businessPlan: Parameters<typeof hasFeatureAccess>[0],
) {
  const canAutoFollowUpByPlan = hasFeatureAccess(businessPlan, "autoFollowUps");
  const activeAutoFollowUpLimit = getUsageLimit(
    businessPlan,
    "activeAutoFollowUpsPerBusiness",
  );
  const activeAutoFollowUpCount = canAutoFollowUpByPlan
    ? await getActiveAutoFollowUpCount(businessId)
    : 0;
  const canAutoFollowUp =
    canAutoFollowUpByPlan &&
    (activeAutoFollowUpLimit === null ||
      activeAutoFollowUpCount < activeAutoFollowUpLimit);

  return {
    canAutoFollowUp,
    activeAutoFollowUpCount,
    activeAutoFollowUpLimit,
    autoFollowUpUnavailableNote:
      canAutoFollowUpByPlan && !canAutoFollowUp
        ? "You've reached your plan's limit for active auto follow-ups. Stop or complete one to start another."
        : undefined,
  };
}

export function buildSendDialogProps({
  acknowledgeAction,
  autoFollowUpUnavailableNote,
  businessLogoStoragePath,
  businessName,
  businessPlan,
  businessSlug,
  canAutoFollowUp,
  createFollowUpAction,
  customerQuoteUrl,
  items,
  logEventAction,
  needsAiConfirmation,
  previewHref,
  quote,
  scopeBlocks,
  paymentSchedule,
  sendAction,
}: SendDialogContext & {
  items: React.ComponentProps<typeof QuotePreview>["items"];
  scopeBlocks: NonNullable<
    React.ComponentProps<typeof QuotePreview>["scopeBlocks"]
  >;
  paymentSchedule: React.ComponentProps<typeof QuotePreview>["paymentSchedule"];
  canAutoFollowUp: boolean;
  autoFollowUpUnavailableNote?: string;
}): React.ComponentProps<typeof SendQuoteDialog> {
  return {
    sendAction,
    logEventAction,
    createFollowUpAction,
    quote,
    customerQuoteUrl,
    businessName,
    isRequoEmailAvailable:
      isEmailConfigured &&
      quote.customerContactMethod === "email" &&
      !!quote.customerEmail,
    pdfExportHref: getBusinessQuoteExportPath(businessSlug, quote.id, "pdf"),
    canAutoFollowUp,
    autoFollowUpUnavailableNote,
    unpricedItemCount: items.filter((item) => item.unitPriceInCents <= 0).length,
    needsAiConfirmation,
    acknowledgeAction,
    previewHref,
    previewData: {
      businessName,
      businessLogoStoragePath,
      businessSlug,
      quoteNumber: quote.quoteNumber,
      title: quote.title,
      customerName: quote.customerName,
      customerEmail: quote.customerEmail,
      currency: quote.currency,
      validUntil: quote.validUntil,
      notes: quote.notes,
      terms: quote.terms,
      items,
      scopeBlocks,
      paymentSchedule: paymentSchedule ?? null,
      subtotalInCents: quote.subtotalInCents,
      discountInCents: quote.discountInCents,
      taxInCents: quote.taxInCents,
      taxLabel: quote.taxLabel,
      totalInCents: quote.totalInCents,
      version: quote.version,
      showWatermark: !hasFeatureAccess(businessPlan, "removeWatermark"),
    },
  };
}
