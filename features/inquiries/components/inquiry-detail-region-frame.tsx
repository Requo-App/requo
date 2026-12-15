/**
 * Inquiry detail frame region: params/context resolution, core row load,
 * and the streamed-region composition for the inquiry detail page.
 */
import Link from "next/link";
import {
  ReceiptText,
} from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import {
  DashboardDetailLayout,
  DashboardDetailHeader,
  DashboardPage,
  DashboardSidebarStack,
} from "@/components/shared/dashboard-layout";
import { ArchivedRecordBanner } from "@/components/shared/archived-record-banner";
import { DetailSectionFallback } from "@/components/shared/detail-section-fallback";
import { RegionErrorBoundary } from "@/components/shared/region-error-boundary";
import { DetailSectionErrorFallback } from "@/components/shared/region-error-fallback";
import { InquiryWorkflowSteps } from "@/features/businesses/components/workflow-steps";
import { createInquiryFollowUpAction } from "@/features/follow-ups/actions-create";
import {
  getCustomSubmittedFields,
} from "@/features/inquiries/form-config";
import {
  getContactMethodLabel,
  getCustomerContactEmail,
  shouldShowPreferredContactTile,
} from "@/features/inquiries/utils";
import { addInquiryNoteAction } from "@/features/inquiries/actions-notes";
import {
  archiveInquiryAction,
  deleteInquiryAction,
  unarchiveInquiryAction,
} from "@/features/inquiries/actions-lifecycle";
import { changeInquiryStatusAction } from "@/features/inquiries/actions-status";
import { completeInquiryIntakeAction } from "@/features/inquiries/actions-intake";
import { AgentTranscriptSection } from "@/features/inquiries/components/agent-transcript-section";
import { InquiryQuoteActions } from "@/features/inquiries/components/inquiry-quote-actions";
import { InquiryRecordStateBadge } from "@/features/inquiries/components/inquiry-record-state-badge";
import { InquiryManageDropdown } from "@/features/inquiries/components/inquiry-manage-dropdown";
import { InquiryStatusBadge } from "@/features/inquiries/components/inquiry-status-badge";
import { InquiryViewedTracker } from "@/features/inquiries/components/inquiry-viewed-tracker";
import {
  getInquiryDetailCoreForBusiness,
  getInquiryRelatedQuotesForBusiness,
} from "@/features/inquiries/queries";
import { inquiryRouteParamsSchema } from "@/features/inquiries/schemas";
import {
  formatInquiryDate,
} from "@/features/inquiries/utils";
import {
  type InquiryWorkflowStatus,
} from "@/features/inquiries/types";
import {
  getBusinessInquiriesPath,
  getBusinessInquiryExportPath,
  getBusinessInquiryPath,
  getBusinessNewQuotePath,
} from "@/features/businesses/routes";
import { Button } from "@/components/ui/button";
import {
  MobileHeaderSlot,
  mobileNavbarIconButtonClassName,
} from "@/components/shell/mobile-header-slot";
import { getAppShellContext } from "@/lib/app-shell/context";

import {
  InquiryActivityRegion,
  InquiryAttachmentsRegion,
  InquiryCustomerHistoryRegion,
  InquiryDuplicateBannerRegion,
  InquiryFollowUpsRegion,
  InquiryNotesRegion,
} from "./inquiry-detail-region-stream";
import {
  InquiryContactSection,
  InquiryIntakeCompletionRegion,
  InquiryOverviewSection,
  InquiryRelatedQuotesSection,
} from "./inquiry-detail-region-sections";
import {
  CustomerHistoryFallback,
  FollowUpPanelFallback,
} from "./inquiry-detail-region-fallbacks";
export type InquiryDetailPageProps = {
  params: Promise<{ businessSlug: string; id: string }>;
};

/* -------------------------------------------------------------------------- */
/*  Main detail region — resolves params + context + core row                 */
/* -------------------------------------------------------------------------- */

export async function InquiryDetailRegion({
  params,
}: InquiryDetailPageProps) {
  const resolvedParams = await params;
  const { businessContext } = await getAppShellContext(resolvedParams.businessSlug);

  const parsedParams = inquiryRouteParamsSchema.safeParse(resolvedParams);

  if (!parsedParams.success) {
    notFound();
  }
  const businessSlug = businessContext.business.slug;
  const businessId = businessContext.business.id;
  const inquiryId = parsedParams.data.id;
  // The header's primary action switches on whether this inquiry already has
  // quotes, so the core row and the related quotes resolve together. The
  // heavier feeds (attachments, notes, activity) stream in their own regions.
  const [inquiry, relatedQuotes] = await Promise.all([
    getInquiryDetailCoreForBusiness({ businessId, inquiryId }),
    getInquiryRelatedQuotesForBusiness({ businessId, inquiryId }),
  ]);

  if (!inquiry) {
    notFound();
  }

  // Shared per-business read receipt runs client-side via
  // `<InquiryViewedTracker>` (Server Action + `updateTag`). Doing the DB
  // write + `updateTag` here during render throws
  // "used updateTag during render which is unsupported".
  const isUnreadInitially = !inquiry.firstViewedAt;

  const noteAction = addInquiryNoteAction.bind(null, inquiry.id);
  const statusAction = changeInquiryStatusAction.bind(null, inquiry.id);
  const archiveAction = archiveInquiryAction.bind(null, inquiry.id);
  const unarchiveAction = unarchiveInquiryAction.bind(null, inquiry.id);
  const deleteAction = deleteInquiryAction.bind(null, inquiry.id);
  const intakeCompletionAction = completeInquiryIntakeAction.bind(
    null,
    inquiry.id,
  );
  const createFollowUpAction = createInquiryFollowUpAction.bind(null, inquiry.id);
  const customFields = getCustomSubmittedFields(
    inquiry.submittedFieldSnapshot,
  );

  const canGenerateQuote = inquiry.recordState !== "archived";
  const workflowStatus: InquiryWorkflowStatus =
    inquiry.status === "quoted" ||
    inquiry.status === "won" ||
    inquiry.status === "lost"
      ? inquiry.status
      : "waiting";
  const customerContactEmail = getCustomerContactEmail(inquiry);
  const showPreferredContact = shouldShowPreferredContactTile(inquiry);
  const preferredContactLabel = getContactMethodLabel(
    inquiry.customerContactMethod,
  );

  return (
    <DashboardPage className="pb-24">
      <InquiryViewedTracker
        inquiryId={inquiry.id}
        isUnreadInitially={isUnreadInitially}
      />
      <Suspense fallback={null}>
        <InquiryDuplicateBannerRegion
          businessId={businessId}
          businessSlug={businessSlug}
          inquiryId={inquiry.id}
        />
      </Suspense>
      {inquiry.recordState === "archived" ? (
        <ArchivedRecordBanner
          recordLabel="inquiry"
          redirectHref={getBusinessInquiryPath(businessSlug, inquiry.id)}
          unarchiveAction={unarchiveAction}
        />
      ) : null}
      <DashboardDetailHeader
        className="[&_.dashboard-actions]:max-lg:hidden"
        eyebrow={`Inquiry ${inquiry.id.slice(0, 8)}`}
        title={inquiry.customerName}
        description={`Received ${formatInquiryDate(inquiry.submittedAt)} · ${inquiry.requestedDeadline ? `Deadline ${formatInquiryDate(inquiry.requestedDeadline)}` : "No deadline"}`}
        meta={
          <>
            <InquiryStatusBadge status={inquiry.status} />
            {inquiry.recordState !== "active" ? (
              <InquiryRecordStateBadge state={inquiry.recordState} />
            ) : null}
          </>
        }
        actions={
          <MobileHeaderSlot desktopClassName="grid w-full gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-end [&_[data-slot=button]]:w-full sm:[&_[data-slot=button]]:w-auto">
            {relatedQuotes ? (
              <InquiryQuoteActions
                businessSlug={businessSlug}
                relatedQuotes={relatedQuotes}
                canGenerateQuote={canGenerateQuote}
                inquiryId={inquiry.id}
                currency={businessContext.business.defaultCurrency}
              />
            ) : canGenerateQuote ? (
              <Button
                asChild
                aria-label="Generate quote"
                title="Generate quote"
                size="sm"
                className={mobileNavbarIconButtonClassName}
              >
                <Link href={getBusinessNewQuotePath(businessSlug, inquiry.id)}>
                  <ReceiptText data-icon="inline-start" />
                  <span className="hidden lg:inline">Generate quote</span>
                </Link>
              </Button>
            ) : null}
            {relatedQuotes &&
            relatedQuotes.count === 1 &&
            canGenerateQuote ? (
              <Button
                asChild
                variant="outline"
                aria-label="Generate quote"
                title="Generate quote"
                size="sm"
                className={mobileNavbarIconButtonClassName}
              >
                <Link href={getBusinessNewQuotePath(businessSlug, inquiry.id)}>
                  <ReceiptText data-icon="inline-start" />
                  <span className="hidden lg:inline">Generate quote</span>
                </Link>
              </Button>
            ) : null}
            <InquiryManageDropdown
              workflowStatus={workflowStatus}
              recordState={inquiry.recordState}
              businessInquiryListHref={getBusinessInquiriesPath(businessSlug)}
              statusAction={statusAction}
              archiveAction={archiveAction}
              unarchiveAction={unarchiveAction}
              deleteAction={deleteAction}
              pdfHref={getBusinessInquiryExportPath(
                businessSlug,
                inquiry.id,
                "pdf",
              )}
              pngHref={getBusinessInquiryExportPath(
                businessSlug,
                inquiry.id,
                "png",
              )}
            />
          </MobileHeaderSlot>
        }
      />

      <InquiryWorkflowSteps status={inquiry.status} />

      <DashboardDetailLayout className="xl:grid-cols-[1.45fr_0.95fr]">
        <DashboardSidebarStack>
          <InquiryOverviewSection
            businessSlug={businessSlug}
            customFields={customFields}
            inquiry={inquiry}
          />

          <Suspense fallback={null}>
            <InquiryIntakeCompletionRegion
              action={intakeCompletionAction}
              businessId={businessId}
              inquiryId={inquiry.id}
            />
          </Suspense>

          <Suspense fallback={null}>
            <InquiryAttachmentsRegion
              businessId={businessId}
              inquiryId={inquiry.id}
            />
          </Suspense>

          <div className="dashboard-detail-support-grid">
            <Suspense fallback={<DetailSectionFallback rows={2} />}>
              <InquiryNotesRegion
                businessId={businessId}
                inquiryId={inquiry.id}
                noteAction={noteAction}
              />
            </Suspense>

            <RegionErrorBoundary fallback={<DetailSectionErrorFallback title="Customer history" />}>
              <Suspense fallback={<CustomerHistoryFallback />}>
                <InquiryCustomerHistoryRegion
                  businessId={businessId}
                  businessSlug={businessSlug}
                  customerContactHandle={inquiry.customerContactHandle}
                  customerEmail={inquiry.customerEmail}
                  excludeQuoteId={relatedQuotes?.latest.id ?? null}
                  inquiryId={inquiry.id}
                />
              </Suspense>
            </RegionErrorBoundary>

            <Suspense fallback={<DetailSectionFallback />}>
              <InquiryActivityRegion
                businessId={businessId}
                inquiryId={inquiry.id}
              />
            </Suspense>
          </div>
        </DashboardSidebarStack>

        <DashboardSidebarStack>
          <InquiryContactSection
            customerContactEmail={customerContactEmail}
            inquiry={inquiry}
            preferredContactLabel={preferredContactLabel}
            showPreferredContact={showPreferredContact}
          />

          <div id="follow-ups">
            <RegionErrorBoundary fallback={<DetailSectionErrorFallback title="Follow-ups" />}>
              <Suspense fallback={<FollowUpPanelFallback />}>
                <InquiryFollowUpsRegion
                  businessId={businessId}
                  businessPlan={businessContext.business.plan}
                  businessSlug={businessSlug}
                  businessTimezone={businessContext.business.timezone}
                  createAction={createFollowUpAction}
                  inquiryId={inquiry.id}
                  customerContactMethod={inquiry.customerContactMethod}
                  customerName={inquiry.customerName}
                />
              </Suspense>
            </RegionErrorBoundary>
          </div>

          <InquiryRelatedQuotesSection
            businessSlug={businessSlug}
            canGenerateQuote={canGenerateQuote}
            currency={businessContext.business.defaultCurrency}
            inquiryId={inquiry.id}
            relatedQuotes={relatedQuotes}
          />

          <RegionErrorBoundary
            fallback={
              <DetailSectionErrorFallback title="Public chat transcript" />
            }
          >
            <Suspense fallback={null}>
              <AgentTranscriptSection
                businessId={businessId}
                inquiryId={inquiry.id}
              />
            </Suspense>
          </RegionErrorBoundary>
        </DashboardSidebarStack>
      </DashboardDetailLayout>
    </DashboardPage>
  );
}
