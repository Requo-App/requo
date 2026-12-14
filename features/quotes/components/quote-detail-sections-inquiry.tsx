/**
 * Linked-inquiry section for the quote detail page.
 *
 * Extracted from `quote-detail-sections.tsx`, which remains the public
 * entry point and re-exports the public surface.
 */
import Link from "next/link";

import {
  DashboardDetailFeed,
  DashboardDetailFeedItem,
  DashboardEmptyState,
  DashboardSection,
} from "@/components/shared/dashboard-layout";
import { InfoTile } from "@/components/shared/info-tile";
import { TruncatedTextWithTooltip } from "@/components/shared/truncated-text-with-tooltip";
import { Button } from "@/components/ui/button";
import { InquiryRecordStateBadge } from "@/features/inquiries/components/inquiry-record-state-badge";
import { InquiryStatusBadge } from "@/features/inquiries/components/inquiry-status-badge";
import {
  getCustomerContactEmail,
} from "@/features/inquiries/utils";
import { formatInquiryDate } from "@/features/inquiries/utils";
import { getBusinessInquiryPath } from "@/features/businesses/routes";
import type {
  DashboardQuoteDetailCore,
} from "@/features/quotes/types";

export function QuoteLinkedInquirySection({
  businessSlug,
  quote,
}: {
  businessSlug: string;
  quote: DashboardQuoteDetailCore;
}) {
  return (
    <DashboardSection
      description="Original inquiry context."
      footer={
        quote.linkedInquiry ? (
          <Button asChild variant="outline">
            <Link href={getBusinessInquiryPath(businessSlug, quote.linkedInquiry.id)}>
              Open inquiry
            </Link>
          </Button>
        ) : null
      }
      title="Linked inquiry"
    >
      {quote.linkedInquiry ? (
        <div className="flex flex-col gap-4">
          <DashboardDetailFeed>
            <DashboardDetailFeedItem
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <InquiryStatusBadge status={quote.linkedInquiry.status} />
                  {quote.linkedInquiry.recordState !== "active" ? (
                    <InquiryRecordStateBadge
                      state={quote.linkedInquiry.recordState}
                    />
                  ) : null}
                </div>
              }
              meta={
                <>
                  <TruncatedTextWithTooltip
                    className="max-w-52"
                    text={
                      getCustomerContactEmail(quote.linkedInquiry) ??
                      quote.linkedInquiry.customerContactHandle
                    }
                  />
                  <span aria-hidden="true">|</span>
                  <TruncatedTextWithTooltip
                    className="max-w-52"
                    text={quote.linkedInquiry.subject ?? quote.linkedInquiry.customerName}
                  />
                </>
              }
              title={quote.linkedInquiry.customerName}
            />
          </DashboardDetailFeed>
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoTile label="Subject" value={quote.linkedInquiry.subject ?? "—"} />
            <InfoTile
              label="Deadline"
              value={
                quote.linkedInquiry.requestedDeadline
                  ? formatInquiryDate(quote.linkedInquiry.requestedDeadline)
                  : "No deadline"
              }
            />
          </div>
        </div>
      ) : (
        <DashboardEmptyState
          description="This quote was created manually. Continue editing here or share the customer view when it is ready."
          title="No linked inquiry"
          variant="section"
        />
      )}
    </DashboardSection>
  );
}
