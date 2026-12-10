/**
 * Quote detail frame region: params/context resolution, core quote load,
 * and the streamed-region composition for the quote detail page.
 */
import { notFound } from "next/navigation";

import { updateQuoteAction } from "@/features/quotes/actions-editor";
import {
  archiveQuoteAction,
  deleteDraftQuoteAction,
  restoreArchivedQuoteAction,
  voidQuoteAction,
} from "@/features/quotes/actions-lifecycle";
import { completeAcceptedQuoteAction } from "@/features/quotes/actions-response";
import {
  acknowledgeQuoteUncertaintyAction,
  logQuoteSendEventAction,
  sendQuoteAction,
  stopAutoFollowUpAction,
} from "@/features/quotes/actions-send";
import { createQuoteFollowUpAction } from "@/features/follow-ups/actions-create";
import {
  getContactMethodLabel,
  getCustomerContactEmail,
  shouldShowPreferredContactTile,
} from "@/features/inquiries/utils";
import { hasFeatureAccess } from "@/lib/plans/entitlements";
import { saveQuoteAsTemplateAction } from "@/features/quotes/quote-library-actions";
import {
  getAcceptanceForBusiness,
  getBusinessContactEmailForPreview,
  getQuoteDetailCoreForBusiness,
} from "@/features/quotes/queries";
import { quoteRouteParamsSchema } from "@/features/quotes/schemas";
import {
  getPublicQuoteUrl,
} from "@/features/quotes/utils";
import {
  getBusinessQuotePreviewPath,
} from "@/features/businesses/routes";
import { getInvoiceIdByQuoteId } from "@/features/invoices/queries";
import { env } from "@/lib/env";
import { getAppShellContext } from "@/lib/app-shell/context";

export async function loadQuoteDetailRegionData(
  params: Promise<{ businessSlug: string; id: string }>,
) {
  const resolvedParams = await params;
  const { businessContext } = await getAppShellContext(resolvedParams.businessSlug);

  const parsedParams = quoteRouteParamsSchema.safeParse(resolvedParams);

  if (!parsedParams.success) {
    notFound();
  }
  const businessSlug = businessContext.business.slug;
  const businessId = businessContext.business.id;
  const quoteId = parsedParams.data.id;

  const [quote, businessContactEmail, linkedInvoice, acceptance] = await Promise.all([
    getQuoteDetailCoreForBusiness({ businessId, quoteId }),
    getBusinessContactEmailForPreview(businessId),
    getInvoiceIdByQuoteId({ businessId, quoteId }).catch((error) => {
      console.error("Failed to load linked invoice.", { quoteId }, error);
      return null;
    }),
    getAcceptanceForBusiness({ businessId, quoteId }).catch((error) => {
      console.error("Failed to load quote acceptance.", { quoteId }, error);
      return null;
    }),
  ]);

  if (!quote) {
    notFound();
  }

  const updateAction = updateQuoteAction.bind(null, quote.id);
  const archiveAction = archiveQuoteAction.bind(null, quote.id);
  const deleteDraftAction = deleteDraftQuoteAction.bind(null, quote.id);
  const completeAction = completeAcceptedQuoteAction.bind(null, quote.id);
  const restoreArchivedAction = restoreArchivedQuoteAction.bind(null, quote.id);
  const sendAction = sendQuoteAction.bind(null, quote.id);
  const logEventAction = logQuoteSendEventAction.bind(null, quote.id);
  const createFollowUpAction = createQuoteFollowUpAction.bind(null, quote.id);
  const voidAction = voidQuoteAction.bind(null, quote.id);
  const stopAutoFollowUp = stopAutoFollowUpAction.bind(null, quote.id);
  const saveAsTemplate = saveQuoteAsTemplateAction.bind(null, quote.id);
  const canSaveAsTemplate = hasFeatureAccess(
    businessContext.business.plan,
    "quoteLibrary",
  );
  const customerQuotePath = quote.publicToken
    ? getPublicQuoteUrl(quote.publicToken)
    : null;
  const customerQuoteUrl = customerQuotePath
    ? new URL(customerQuotePath, env.BETTER_AUTH_URL).toString()
    : null;

  const isArchived = quote.archivedAt !== null;
  const viewedWithoutResponse = Boolean(
    quote.status === "sent" &&
      quote.publicViewedAt &&
      !quote.customerRespondedAt,
  );
  const visibleQuoteReminders = quote.reminders.filter(
    (reminder) => reminder !== "follow_up_due",
  );
  const customerViewCopy =
    quote.status === "sent"
      ? {
          title: "Waiting for customer response",
        }
      : quote.status === "voided"
        ? {
            title: "Quote voided",
          }
        : {
            title: `Quote ${quote.status}`,
          };
  const quoteContactEmail = getCustomerContactEmail(quote);
  const showQuotePreferredContact = shouldShowPreferredContactTile(quote);
  const quotePreferredContactLabel = getContactMethodLabel(
    quote.customerContactMethod,
  );
  const needsAiConfirmation =
    quote.status === "draft" &&
    quote.aiReadiness === "needs_confirmation" &&
    !quote.aiAcknowledgedAt;
  const acknowledgeAction =
    quote.status === "draft"
      ? acknowledgeQuoteUncertaintyAction.bind(null, quote.id)
      : undefined;

  const sendDialogContext = {
    businessId,
    businessName: businessContext.business.name,
    businessPlan: businessContext.business.plan,
    businessSlug,
    businessLogoStoragePath: businessContext.business.logoStoragePath,
    customerQuoteUrl,
    needsAiConfirmation,
    acknowledgeAction,
    quote,
    sendAction,
    logEventAction,
    createFollowUpAction,
    previewHref: getBusinessQuotePreviewPath(businessSlug, quote.id),
  };

  return {
    acceptance,
    archiveAction,
    businessContactEmail,
    businessContext,
    businessId,
    businessSlug,
    canSaveAsTemplate,
    completeAction,
    createFollowUpAction,
    customerQuotePath,
    customerQuoteUrl,
    customerViewCopy,
    deleteDraftAction,
    isArchived,
    linkedInvoice,
    logEventAction,
    quote,
    quoteContactEmail,
    quoteId,
    quotePreferredContactLabel,
    restoreArchivedAction,
    saveAsTemplate,
    sendAction,
    sendDialogContext,
    showQuotePreferredContact,
    stopAutoFollowUp,
    updateAction,
    viewedWithoutResponse,
    visibleQuoteReminders,
    voidAction,
  };
}

export type QuoteDetailRegionData = Awaited<
  ReturnType<typeof loadQuoteDetailRegionData>
>;
