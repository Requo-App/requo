/** Quote detail side regions: activity, customer history, revision section, follow-ups, and their fallbacks. */

import {
  DashboardSection,
} from "@/components/shared/dashboard-layout";

import { FollowUpPanel } from "@/features/follow-ups/components/follow-up-panel";
import { getCustomerHistoryForBusiness } from "@/features/customer-history/queries";
import { hasFeatureAccess } from "@/lib/plans/entitlements";
import { ReviseQuoteButton } from "@/features/quotes/components/revise-quote-button";
import { RevisionRequestFeedback } from "@/features/quotes/components/revision-request-feedback";
import { AutoFollowUpStatus } from "@/features/quotes/components/auto-follow-up-status";
import { getFollowUpsForQuote } from "@/features/follow-ups/queries";
import {
  getQuoteActivitiesForBusiness,
  getRevisionRequestsForQuote,
} from "@/features/quotes/queries";
import type {
  DashboardQuoteDetailCore,
} from "@/features/quotes/types";
import {
  CustomerHistorySheetSection,
  QuoteActivitySheetSection,
  resolveAutoFollowUpGate,
} from "@/features/quotes/components/quote-detail-sections";

export async function QuoteActivityRegion({
  businessId,
  quoteId,
}: {
  businessId: string;
  quoteId: string;
}) {
  const activities = await getQuoteActivitiesForBusiness({ businessId, quoteId });

  return <QuoteActivitySheetSection activities={activities} />;
}

export async function QuoteCustomerHistoryRegion({
  businessId,
  businessSlug,
  customerContactHandle,
  customerEmail,
  excludeInquiryId,
  excludeQuoteId,
}: {
  businessId: string;
  businessSlug: string;
  customerContactHandle: string;
  customerEmail: string | null;
  excludeInquiryId: string | null;
  excludeQuoteId: string | null;
}) {
  const history = await getCustomerHistoryForBusiness({
    businessId,
    customerEmail,
    customerContactHandle,
    excludeInquiryId,
    excludeQuoteId,
  });

  return (
    <CustomerHistorySheetSection history={history} businessSlug={businessSlug} />
  );
}

export async function QuoteRevisionSectionRegion({
  businessId,
  quoteId,
}: {
  businessId: string;
  quoteId: string;
}) {
  const revisionRequests = await getRevisionRequestsForQuote(businessId, quoteId);

  return (
    <DashboardSection
      description="The customer has requested changes. Review their feedback, then create a new version to edit and re-send."
      title="Revision requested"
    >
      <RevisionRequestFeedback requests={revisionRequests} />
      <div className="mt-4">
        <ReviseQuoteButton quoteId={quoteId} />
      </div>
    </DashboardSection>
  );
}

export async function QuoteFollowUpsRegion({
  businessId,
  businessPlan,
  businessSlug,
  businessTimezone,
  createFollowUpAction,
  mode,
  quote,
  stopAutoFollowUp,
  viewedWithoutResponse = false,
}: {
  businessId: string;
  businessPlan: Parameters<typeof hasFeatureAccess>[0];
  businessSlug: string;
  businessTimezone: string;
  createFollowUpAction: React.ComponentProps<typeof FollowUpPanel>["createAction"];
  mode: "draft" | "published";
  quote: DashboardQuoteDetailCore;
  stopAutoFollowUp: React.ComponentProps<typeof AutoFollowUpStatus>["stopAction"];
  viewedWithoutResponse?: boolean;
}) {
  const [followUps, gate] = await Promise.all([
    getFollowUpsForQuote({ businessId, quoteId: quote.id }),
    resolveAutoFollowUpGate(businessId, businessPlan),
  ]);

  const hasPendingFollowUp = followUps.some(
    (followUp) => followUp.status === "pending",
  );

  return (
    <>
      {quote.autoFollowUpEnabled ? (
        <AutoFollowUpStatus
          enabled={quote.autoFollowUpEnabled}
          attempts={quote.autoFollowUpAttempts}
          maxAttempts={quote.autoFollowUpMaxAttempts}
          delayDays={quote.autoFollowUpDelayDays}
          stoppedAt={quote.autoFollowUpStoppedAt}
          activeCount={gate.activeAutoFollowUpCount}
          activeLimit={gate.activeAutoFollowUpLimit}
          stopAction={stopAutoFollowUp}
        />
      ) : null}
      <FollowUpPanel
        businessSlug={businessSlug}
        createAction={createFollowUpAction}
        ctaDescription={
          mode === "published" && viewedWithoutResponse
            ? "Set a reminder to follow up now that the customer has viewed this quote."
            : "Set a reminder to check back after sharing this quote."
        }
        defaultChannel={quote.customerContactMethod}
        defaultReason={
          mode === "published" && viewedWithoutResponse
            ? "Follow up because the customer viewed this quote but has not responded."
            : "Follow up with the customer about this quote if they have not responded."
        }
        defaultTitle={`Follow up on quote ${quote.quoteNumber}`}
        followUps={followUps}
        plan={businessPlan}
        timezone={businessTimezone}
        sharedQuoteWithoutFollowUp={
          mode === "published" && quote.status === "sent" && !hasPendingFollowUp
        }
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Sections                                                                  */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/*  Fallbacks                                                                  */
/* -------------------------------------------------------------------------- */

export function FollowUpPanelFallback() {
  return (
    <DashboardSection
      description="Loading follow-up reminders..."
      title="Follow-ups"
    >
      <div className="flex flex-col gap-3">
        <div className="soft-panel animate-pulse shadow-none">
          <div className="h-4 w-40 rounded bg-muted" />
          <div className="mt-2 h-3 w-64 rounded bg-muted" />
        </div>
      </div>
    </DashboardSection>
  );
}

export function QuoteCustomerHistoryFallback() {
  return (
    <DashboardSection
      contentClassName="flex flex-col gap-4"
      description="Past records for this customer."
      title="Customer history"
    >
      <div className="grid animate-pulse gap-3 sm:grid-cols-2">
        <div className="soft-panel shadow-none">
          <div className="h-3 w-20 rounded bg-muted" />
          <div className="mt-2 h-5 w-8 rounded bg-muted" />
        </div>
        <div className="soft-panel shadow-none">
          <div className="h-3 w-20 rounded bg-muted" />
          <div className="mt-2 h-5 w-8 rounded bg-muted" />
        </div>
      </div>
    </DashboardSection>
  );
}

