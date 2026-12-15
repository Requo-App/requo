/** Quote send-section and editor regions. */

import {
  DashboardSection,
} from "@/components/shared/dashboard-layout";

import { QuoteEditor } from "@/features/quotes/components/quote-editor";
import { hasFeatureAccess } from "@/lib/plans/entitlements";
import { RevisionRequestFeedback } from "@/features/quotes/components/revision-request-feedback";
import { SendQuoteDialog } from "@/features/quotes/components/send-quote-dialog";
import { getQuoteLibraryForBusiness } from "@/features/quotes/quote-library-queries";
import {
  getQuoteCustomerVisibleScopeForBusiness,
  getQuoteItemsForBusiness,
  getRevisionRequestsForQuote,
} from "@/features/quotes/queries";
import { getBusinessSettingsForBusiness } from "@/features/settings/queries";
import type {
  DashboardQuoteDetailCore,
} from "@/features/quotes/types";
import {
  getQuoteEditorInitialValuesFromDetail,
} from "@/features/quotes/utils";
import {
  buildSendDialogProps,
  resolveAutoFollowUpGate,
  type SendDialogContext,
} from "@/features/quotes/components/quote-detail-sections";

export async function QuoteSendSectionRegion(props: SendDialogContext) {
  const [items, gate, customerScope] = await Promise.all([
    getQuoteItemsForBusiness({ businessId: props.businessId, quoteId: props.quote.id }),
    resolveAutoFollowUpGate(props.businessId, props.businessPlan),
    getQuoteCustomerVisibleScopeForBusiness({
      businessId: props.businessId,
      quoteId: props.quote.id,
    }),
  ]);

  return (
    <SendQuoteDialog
      {...buildSendDialogProps({ ...props, ...gate, ...customerScope, items })}
    />
  );
}

export async function QuoteEditorRegion({
  businessId,
  businessName,
  businessLogoStoragePath,
  businessPlan,
  businessSlug,
  quote,
  updateAction,
}: {
  businessId: string;
  businessName: string;
  businessLogoStoragePath: string | null;
  businessPlan: Parameters<typeof hasFeatureAccess>[0];
  businessSlug: string;
  quote: DashboardQuoteDetailCore;
  updateAction: React.ComponentProps<typeof QuoteEditor>["action"];
}) {
  // Editor-only payload: the pricing library and business defaults are not
  // needed by the published view, so they load here instead of in the frame.
  const [items, pricingLibrary, businessSettings, revisionRequests] =
    await Promise.all([
      getQuoteItemsForBusiness({ businessId, quoteId: quote.id }),
      getQuoteLibraryForBusiness(businessId),
      getBusinessSettingsForBusiness(businessId),
      quote.status === "revision_requested" || quote.status === "draft"
        ? getRevisionRequestsForQuote(businessId, quote.id)
        : Promise.resolve([]),
    ]);

  const linkedInquiry = quote.linkedInquiry;

  return (
    <>
      {revisionRequests.length > 0 ? (
        <DashboardSection
          description="Customer feedback from the previous version. Use this to guide your edits."
          title="Revision feedback"
        >
          <RevisionRequestFeedback requests={revisionRequests} />
        </DashboardSection>
      ) : null}

      <QuoteEditor
        action={updateAction}
        businessDefaults={
          businessSettings
            ? {
                defaultQuoteNotes: businessSettings.defaultQuoteNotes,
                defaultQuoteTerms: businessSettings.defaultQuoteTerms,
                defaultQuoteValidityDays: businessSettings.defaultQuoteValidityDays,
              }
            : undefined
        }
        businessName={businessName}
        businessSlug={businessSlug}
        businessLogoStoragePath={businessLogoStoragePath}
        canUseAiGenerator={hasFeatureAccess(businessPlan, "aiQuoteDrafting")}
        canUseQuoteLibrary={hasFeatureAccess(businessPlan, "quoteLibrary")}
        currency={quote.currency}
        initialValues={getQuoteEditorInitialValuesFromDetail({
          ...quote,
          items,
        })}
        key={quote.id}
        linkedInquiry={linkedInquiry}
        pricingLibrary={pricingLibrary}
        quoteNumber={quote.quoteNumber}
        revisionComment={revisionRequests[0]?.message ?? null}
        showFloatingUnsavedChanges
        submitLabel="Save changes"
        submitPendingLabel="Saving changes..."
      />
    </>
  );
}

