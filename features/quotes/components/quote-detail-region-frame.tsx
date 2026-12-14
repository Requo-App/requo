/**
 * Quote detail frame region: params/context resolution, core quote load,
 * and the streamed-region composition for the quote detail page.
 */
import { Suspense } from "react";

import {
  DashboardDetailLayout,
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

import { QuoteWorkflowSteps } from "@/features/businesses/components/workflow-steps";
import { DismissibleQuoteAlert } from "@/features/quotes/components/dismissible-quote-alert";
import { QuoteDetailDiscussionSection } from "@/features/quote-discussions/components/quote-detail-discussion-section";
import {
  formatQuoteDate,
} from "@/features/quotes/utils";
import {
  getBusinessQuotePath,
} from "@/features/businesses/routes";
import {
  QuoteAcceptanceSection,
  QuoteContactSection,
  QuoteCustomerViewSection,
  QuoteLinkedInquirySection,
} from "@/features/quotes/components/quote-detail-sections";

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
import { loadQuoteDetailRegionData } from "./quote-detail-region-data";
import { QuoteDetailHeader } from "./quote-detail-region-frame-header";

export type QuoteDetailPageProps = {
  params: Promise<{ businessSlug: string; id: string }>;
};

export async function QuoteDetailRegion({ params }: QuoteDetailPageProps) {
  const {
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
    quote,
    quoteContactEmail,
    quotePreferredContactLabel,
    restoreArchivedAction,
    saveAsTemplate,
    sendDialogContext,
    showQuotePreferredContact,
    stopAutoFollowUp,
    updateAction,
    viewedWithoutResponse,
    visibleQuoteReminders,
    voidAction,
  } = await loadQuoteDetailRegionData(params);

  return (
    <DashboardPage className="pb-24">
      {isArchived ? (
        <ArchivedRecordBanner
          recordLabel="quote"
          redirectHref={getBusinessQuotePath(businessSlug, quote.id)}
          unarchiveAction={restoreArchivedAction}
        />
      ) : null}
      <QuoteDetailHeader
        archiveAction={archiveAction}
        businessContactEmail={businessContactEmail}
        businessSlug={businessSlug}
        canSaveAsTemplate={canSaveAsTemplate}
        completeAction={completeAction}
        customerQuoteUrl={customerQuoteUrl}
        deleteDraftAction={deleteDraftAction}
        isArchived={isArchived}
        linkedInvoice={linkedInvoice}
        quote={quote}
        restoreArchivedAction={restoreArchivedAction}
        saveAsTemplate={saveAsTemplate}
        sendDialogContext={sendDialogContext}
        voidAction={voidAction}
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
