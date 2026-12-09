/**
 * Quote detail frame region: params/context resolution, core quote load,
 * and the streamed-region composition for the quote detail page.
 */
import Link from "next/link";
import { Receipt } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import {
  DashboardDetailLayout,
  DashboardDetailHeader,
  DashboardPage,
  DashboardSection,
  DashboardSidebarStack,
} from "@/components/shared/dashboard-layout";
import { ArchivedRecordBanner } from "@/components/shared/archived-record-banner";
import { DetailSectionFallback } from "@/components/shared/detail-section-fallback";
import { RegionErrorBoundary } from "@/components/shared/region-error-boundary";
import { DetailSectionErrorFallback } from "@/components/shared/region-error-fallback";
import {
  DashboardQuoteEditorSkeleton,
} from "@/components/shell/dashboard-detail-page-skeleton";
import { Button } from "@/components/ui/button";
import {
  MobileHeaderSlot,
  mobileNavbarIconButtonClassName,
} from "@/components/shell/mobile-header-slot";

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
import { CopyQuoteLinkButton } from "@/features/quotes/components/copy-quote-link-button";
import { QuoteWorkflowSteps } from "@/features/businesses/components/workflow-steps";
import { QuoteManageDropdown } from "@/features/quotes/components/quote-manage-dropdown";
import { hasFeatureAccess } from "@/lib/plans/entitlements";
import { saveQuoteAsTemplateAction } from "@/features/quotes/quote-library-actions";
import { QuoteRecordStateBadge } from "@/features/quotes/components/quote-record-state-badge";
import { DismissibleQuoteAlert } from "@/features/quotes/components/dismissible-quote-alert";
import { QuoteStatusBadge } from "@/features/quotes/components/quote-status-badge";
import { QuoteDetailDiscussionSection } from "@/features/quote-discussions/components/quote-detail-discussion-section";
import {
  getAcceptanceForBusiness,
  getBusinessContactEmailForPreview,
  getQuoteDetailCoreForBusiness,
} from "@/features/quotes/queries";
import { quoteRouteParamsSchema } from "@/features/quotes/schemas";
import {
  formatQuoteDate,
  getPublicQuoteUrl,
} from "@/features/quotes/utils";
import {
  getBusinessInvoicePath,
  getBusinessNewInvoicePath,
  getBusinessQuoteExportPath,
  getBusinessQuotePath,
  getBusinessQuotePreviewPath,
  getBusinessQuotesPath,
} from "@/features/businesses/routes";
import { getInvoiceIdByQuoteId } from "@/features/invoices/queries";
import { env } from "@/lib/env";
import {
  QuoteAcceptanceSection,
  QuoteContactSection,
  QuoteCustomerViewSection,
  QuoteLinkedInquirySection,
} from "@/features/quotes/components/quote-detail-sections";
import { getAppShellContext } from "@/lib/app-shell/context";

import { QuoteHeaderActionsFallback, QuoteHeaderFeedActionsRegion } from "./quote-detail-region-header";
import { QuoteEditorRegion, QuoteSendSectionRegion } from "./quote-detail-region-send";
import { QuotePreviewRegion, QuoteScopeEditorRegion } from "./quote-detail-region-scope";
import {
  FollowUpPanelFallback,
  QuoteActivityRegion,
  QuoteCustomerHistoryFallback,
  QuoteCustomerHistoryRegion,
  QuoteFollowUpsRegion,
  QuoteRevisionSectionRegion,
} from "./quote-detail-region-side";
export type QuoteDetailPageProps = {
  params: Promise<{ businessSlug: string; id: string }>;
};

/*  Frame — params + context + core row + header actions                      */
/* -------------------------------------------------------------------------- */

export async function QuoteDetailRegion({ params }: QuoteDetailPageProps) {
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

  return (
    <DashboardPage className="pb-24">
      {isArchived ? (
        <ArchivedRecordBanner
          recordLabel="quote"
          redirectHref={getBusinessQuotePath(businessSlug, quote.id)}
          unarchiveAction={restoreArchivedAction}
        />
      ) : null}
      <DashboardDetailHeader
        // Doubles the class for specificity so this beats the shared
        // `xl:max-w-xl` cap (same layer, source order not guaranteed).
        actionsClassName="[&.dashboard-detail-header-actions]:xl:max-w-none"
        className="[&_.dashboard-actions]:max-lg:hidden"
        eyebrow={`Quote ${quote.quoteNumber}`}
        title={quote.title}
        description={`${quote.customerName} · ${quote.sentAt ? `Sent ${formatQuoteDate(quote.sentAt)}` : `Created ${formatQuoteDate(quote.createdAt)}`} · Valid until ${formatQuoteDate(quote.validUntil)}`}
        meta={
          <>
            <QuoteStatusBadge status={quote.status} />
            {isArchived ? <QuoteRecordStateBadge state="archived" /> : null}
          </>
        }
        actions={
          <MobileHeaderSlot desktopClassName="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end xl:flex-nowrap [&>[data-slot=button]]:w-full sm:[&>[data-slot=button]]:w-auto">
            {quote.status === "accepted" && !linkedInvoice ? (
              <Button
                asChild
                aria-label="Create invoice"
                title="Create invoice"
                size="sm"
                className={mobileNavbarIconButtonClassName}
              >
                <Link href={getBusinessNewInvoicePath(businessSlug, quote.id)}>
                  <Receipt data-icon="inline-start" />
                  <span className="hidden lg:inline">Create invoice</span>
                </Link>
              </Button>
            ) : null}
            {quote.status === "accepted" && linkedInvoice ? (
              <Button
                asChild
                aria-label={`View invoice ${linkedInvoice.invoiceNumber}`}
                title={`View invoice ${linkedInvoice.invoiceNumber}`}
                size="sm"
                className={mobileNavbarIconButtonClassName}
              >
                <Link
                  href={getBusinessInvoicePath(businessSlug, linkedInvoice.id)}
                >
                  <Receipt data-icon="inline-start" />
                  <span className="hidden lg:inline">View invoice</span>
                </Link>
              </Button>
            ) : null}
            {/* Preview and the draft send dialog both need the line items, so
                they resolve in one feed region instead of holding the
                header's identity and management actions. */}
            <Suspense fallback={<QuoteHeaderActionsFallback />}>
              <QuoteHeaderFeedActionsRegion
                {...sendDialogContext}
                businessContactEmail={businessContactEmail}
                openQuoteHref={customerQuoteUrl}
              />
            </Suspense>
            {quote.status !== "draft" &&
            quote.status !== "accepted" &&
            customerQuoteUrl ? (
              <CopyQuoteLinkButton
                url={customerQuoteUrl}
                variant="outline"
                size="sm"
                compactOnMobile
              />
            ) : null}
            <QuoteManageDropdown
              archiveAction={archiveAction}
              businessQuoteListHref={getBusinessQuotesPath(businessSlug)}
              deleteDraftAction={deleteDraftAction}
              isArchived={isArchived}
              restoreArchivedAction={restoreArchivedAction}
              saveAsTemplateAction={canSaveAsTemplate ? saveAsTemplate : undefined}
              status={quote.status}
              voidAction={voidAction}
              pdfHref={getBusinessQuoteExportPath(businessSlug, quote.id, "pdf")}
              pngHref={getBusinessQuoteExportPath(businessSlug, quote.id, "png")}
              openQuoteHref={customerQuoteUrl}
              showMarkWorkDone={
                quote.status === "accepted" &&
                !quote.completedAt &&
                !quote.canceledAt
              }
              completeAction={completeAction}
            />
          </MobileHeaderSlot>
        }
      />

      <QuoteWorkflowSteps
        status={quote.status}
        publicViewedAt={quote.publicViewedAt}
      />

      {quote.status === "draft" ? (
        <>
          <Suspense fallback={<DashboardQuoteEditorSkeleton />}>
            <QuoteEditorRegion
              businessId={businessId}
              businessName={businessContext.business.name}
              businessLogoStoragePath={businessContext.business.logoStoragePath}
              businessPlan={businessContext.business.plan}
              businessSlug={businessSlug}
              quote={quote}
              updateAction={updateAction}
            />
          </Suspense>

          <Suspense fallback={<DetailSectionFallback rows={3} />}>
            <QuoteScopeEditorRegion businessId={businessId} quoteId={quote.id} businessType={businessContext.business.businessType} />
          </Suspense>

          <DashboardDetailLayout className="xl:grid-cols-[1.25fr_0.75fr]">
            <DashboardSidebarStack>
              <QuoteLinkedInquirySection businessSlug={businessSlug} quote={quote} />
              <Suspense fallback={<DetailSectionFallback rows={2} />}>
                <QuoteActivityRegion businessId={businessId} quoteId={quote.id} />
              </Suspense>
              <RegionErrorBoundary fallback={<DetailSectionErrorFallback title="Customer history" />}>
                <Suspense fallback={<QuoteCustomerHistoryFallback />}>
                  <QuoteCustomerHistoryRegion
                    businessId={businessId}
                    businessSlug={businessSlug}
                    customerContactHandle={quote.customerContactHandle}
                    customerEmail={quote.customerEmail}
                    excludeInquiryId={quote.inquiryId}
                    excludeQuoteId={quote.id}
                  />
                </Suspense>
              </RegionErrorBoundary>
            </DashboardSidebarStack>

            <DashboardSidebarStack>
              <div id="send-quote">
                <DashboardSection
                  description="Send the finished draft to your customer."
                  title="Send quote"
                >
                  <Suspense fallback={<DetailSectionFallback rows={3} />}>
                    <QuoteSendSectionRegion {...sendDialogContext} />
                  </Suspense>
                </DashboardSection>
              </div>

              <div id="follow-ups">
                <RegionErrorBoundary fallback={<DetailSectionErrorFallback title="Follow-ups" />}>
                  <Suspense fallback={<FollowUpPanelFallback />}>
                    <QuoteFollowUpsRegion
                      businessId={businessId}
                      businessPlan={businessContext.business.plan}
                      businessSlug={businessSlug}
                      businessTimezone={businessContext.business.timezone}
                      createFollowUpAction={createFollowUpAction}
                      mode="draft"
                      quote={quote}
                      stopAutoFollowUp={stopAutoFollowUp}
                    />
                  </Suspense>
                </RegionErrorBoundary>
              </div>
            </DashboardSidebarStack>
          </DashboardDetailLayout>
        </>
      ) : (
        <DashboardDetailLayout className="xl:grid-cols-[minmax(0,1.05fr)_0.95fr]">
          <DashboardSidebarStack>

            <Suspense fallback={<DetailSectionFallback rows={6} />}>
              <QuotePreviewRegion
                businessId={businessId}
                businessName={businessContext.business.name}
                businessLogoStoragePath={businessContext.business.logoStoragePath}
                businessSlug={businessSlug}
                quote={quote}
              />
            </Suspense>

            <QuoteLinkedInquirySection businessSlug={businessSlug} quote={quote} />
            <Suspense fallback={<DetailSectionFallback rows={3} />}>
              <QuoteDetailDiscussionSection
                businessId={businessId}
                businessSlug={businessSlug}
                quoteId={quote.id}
              />
            </Suspense>
            <Suspense fallback={<DetailSectionFallback rows={2} />}>
              <QuoteActivityRegion businessId={businessId} quoteId={quote.id} />
            </Suspense>
            <RegionErrorBoundary fallback={<DetailSectionErrorFallback title="Customer history" />}>
              <Suspense fallback={<QuoteCustomerHistoryFallback />}>
                <QuoteCustomerHistoryRegion
                  businessId={businessId}
                  businessSlug={businessSlug}
                  customerContactHandle={quote.customerContactHandle}
                  customerEmail={quote.customerEmail}
                  excludeInquiryId={quote.inquiryId}
                  excludeQuoteId={quote.id}
                />
              </Suspense>
            </RegionErrorBoundary>
          </DashboardSidebarStack>

          <DashboardSidebarStack>
            {quote.status === "revision_requested" ? (
              <Suspense fallback={<DetailSectionFallback rows={3} />}>
                <QuoteRevisionSectionRegion businessId={businessId} quoteId={quote.id} />
              </Suspense>
            ) : null}

            <QuoteCustomerViewSection
              customerQuotePath={customerQuotePath}
              customerQuoteUrl={customerQuoteUrl}
              customerViewCopy={customerViewCopy}
              quote={quote}
              visibleQuoteReminders={visibleQuoteReminders}
            />

            {quote.status === "accepted" ? (
              <QuoteAcceptanceSection acceptance={acceptance} quote={quote} />
            ) : null}

            <QuoteContactSection
              quote={quote}
              quoteContactEmail={quoteContactEmail}
              quotePreferredContactLabel={quotePreferredContactLabel}
              showQuotePreferredContact={showQuotePreferredContact}
            />

            <div id="follow-ups">
              <RegionErrorBoundary fallback={<DetailSectionErrorFallback title="Follow-ups" />}>
                <Suspense fallback={<FollowUpPanelFallback />}>
                  <QuoteFollowUpsRegion
                    businessId={businessId}
                    businessPlan={businessContext.business.plan}
                    businessSlug={businessSlug}
                    businessTimezone={businessContext.business.timezone}
                    createFollowUpAction={createFollowUpAction}
                    mode="published"
                    quote={quote}
                    stopAutoFollowUp={stopAutoFollowUp}
                    viewedWithoutResponse={viewedWithoutResponse}
                  />
                </Suspense>
              </RegionErrorBoundary>
            </div>

            {visibleQuoteReminders.includes("expiring_soon") ? (
              <DismissibleQuoteAlert
                id={`quote-${quote.id}-expiring`}
                title="Quote expiring soon"
                description={`This quote expires on ${formatQuoteDate(quote.validUntil)}.`}
              />
            ) : null}
          </DashboardSidebarStack>
        </DashboardDetailLayout>
      )}
    </DashboardPage>
  );
}

/* -------------------------------------------------------------------------- */
/*  Streaming regions                                                         */
/* -------------------------------------------------------------------------- */

