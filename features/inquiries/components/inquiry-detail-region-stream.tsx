/** Inquiry detail streaming regions: duplicate banner, attachments, notes, activity, customer history, follow-ups. */
import {
  FileText,
} from "lucide-react";

import {
  DashboardDetailFeed,
  DashboardDetailFeedItem,
  DashboardSection,
} from "@/components/shared/dashboard-layout";
import { TruncatedTextWithTooltip } from "@/components/shared/truncated-text-with-tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { getCustomerHistoryForBusiness } from "@/features/customer-history/queries";
import { FollowUpPanel } from "@/features/follow-ups/components/follow-up-panel";
import { getFollowUpsForInquiry } from "@/features/follow-ups/queries";
import { InquiryDuplicateBanner } from "@/features/inquiries/components/inquiry-duplicate-banner";
import {
  getInquiryActivitiesForBusiness,
  getInquiryAttachmentsForBusiness,
  getInquiryDuplicateForBusiness,
  getInquiryNotesForBusiness,
} from "@/features/inquiries/queries";
import {
  formatFileSize,
  formatInquiryDateTime,
} from "@/features/inquiries/utils";
import {
  type InquiryNoteActionState,
} from "@/features/inquiries/types";
import type { DuplicateFlag } from "@/features/inquiries/qualification/types";
import { dismissDuplicateWarningAction } from "@/features/inquiries/qualification/actions";
import { Button } from "@/components/ui/button";
import {
  CustomerHistorySheetSection,
  InquiryActivitySheetSection,
  InquiryNotesSheetSection,
} from "@/features/inquiries/components/inquiry-detail-sections";
import type { PlanTier } from "@/lib/plans/plans";

/* -------------------------------------------------------------------------- */
/*  Streaming regions                                                         */
/* -------------------------------------------------------------------------- */

export async function InquiryDuplicateBannerRegion({
  businessId,
  businessSlug,
  inquiryId,
}: {
  businessId: string;
  businessSlug: string;
  inquiryId: string;
}) {
  const duplicateRecord = await getInquiryDuplicateForBusiness({
    businessId,
    inquiryId,
  });

  if (!duplicateRecord || duplicateRecord.dismissedAt) {
    return null;
  }

  return (
    <InquiryDuplicateBanner
      duplicate={{
        originalInquiryId: duplicateRecord.originalInquiryId,
        reason: duplicateRecord.reason as DuplicateFlag["reason"],
        tokenOverlap: duplicateRecord.tokenOverlap,
      }}
      businessSlug={businessSlug}
      dismissAction={dismissDuplicateWarningAction.bind(
        null,
        duplicateRecord.id,
        businessId,
        inquiryId,
      )}
    />
  );
}

export async function InquiryAttachmentsRegion({
  businessId,
  inquiryId,
}: {
  businessId: string;
  inquiryId: string;
}) {
  const attachments = await getInquiryAttachmentsForBusiness({
    businessId,
    inquiryId,
  });

  if (!attachments.length) {
    return null;
  }

  return (
    <DashboardSection
      contentClassName="flex flex-col gap-4"
      description="Files included with the inquiry."
      title="Attachments"
    >
      <div className="soft-panel shadow-none">
        <p className="text-sm font-medium text-foreground">
          {attachments.length} file
          {attachments.length === 1 ? "" : "s"} attached
        </p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Open the attachment list when you need the customer files.
        </p>
      </div>
      <Sheet>
        <SheetTrigger asChild>
          <Button className="w-full sm:w-fit" type="button" variant="outline">
            <FileText data-icon="inline-start" />
            View attachments
          </Button>
        </SheetTrigger>
        <SheetContent className="w-full sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Attachments</SheetTitle>
            <SheetDescription>
              Files included with this inquiry.
            </SheetDescription>
          </SheetHeader>
          <SheetBody className="min-h-0 flex-1">
            <ScrollArea className="h-full pr-4">
              <DashboardDetailFeed>
                {attachments.map((attachment) => (
                  <DashboardDetailFeedItem
                    key={attachment.id}
                    action={
                      <Button asChild size="sm" variant="outline">
                        <a
                          href={`/api/inquiries/${inquiryId}/attachments/${attachment.id}`}
                        >
                          Download
                        </a>
                      </Button>
                    }
                    meta={
                      <>
                        <span>{formatFileSize(attachment.fileSize)}</span>
                        <span aria-hidden="true">|</span>
                        <TruncatedTextWithTooltip
                          className="max-w-44"
                          text={attachment.contentType}
                        />
                        <span aria-hidden="true">|</span>
                        <span>
                          {formatInquiryDateTime(attachment.createdAt)}
                        </span>
                      </>
                    }
                    title={attachment.fileName}
                  />
                ))}
              </DashboardDetailFeed>
            </ScrollArea>
          </SheetBody>
        </SheetContent>
      </Sheet>
    </DashboardSection>
  );
}

export async function InquiryNotesRegion({
  businessId,
  inquiryId,
  noteAction,
}: {
  businessId: string;
  inquiryId: string;
  noteAction: (
    state: InquiryNoteActionState,
    formData: FormData,
  ) => Promise<InquiryNoteActionState>;
}) {
  const notes = await getInquiryNotesForBusiness({ businessId, inquiryId });

  return <InquiryNotesSheetSection noteAction={noteAction} notes={notes} />;
}

export async function InquiryActivityRegion({
  businessId,
  inquiryId,
}: {
  businessId: string;
  inquiryId: string;
}) {
  const activities = await getInquiryActivitiesForBusiness({
    businessId,
    inquiryId,
  });

  return <InquiryActivitySheetSection activities={activities} />;
}

export async function InquiryCustomerHistoryRegion({
  businessId,
  businessSlug,
  customerContactHandle,
  customerEmail,
  excludeQuoteId,
  inquiryId,
}: {
  businessId: string;
  businessSlug: string;
  customerContactHandle: string;
  customerEmail: string | null;
  excludeQuoteId: string | null;
  inquiryId: string;
}) {
  const history = await getCustomerHistoryForBusiness({
    businessId,
    customerEmail,
    customerContactHandle,
    excludeInquiryId: inquiryId,
    excludeQuoteId,
  });

  return (
    <CustomerHistorySheetSection
      businessSlug={businessSlug}
      history={history}
    />
  );
}

export async function InquiryFollowUpsRegion({
  businessId,
  businessPlan,
  businessSlug,
  businessTimezone,
  createAction,
  inquiryId,
  customerContactMethod,
  customerName,
}: {
  businessId: string;
  businessPlan: PlanTier;
  businessSlug: string;
  businessTimezone: string;
  createAction: React.ComponentProps<typeof FollowUpPanel>["createAction"];
  inquiryId: string;
  customerContactMethod: string;
  customerName: string;
}) {
  const followUps = await getFollowUpsForInquiry({ businessId, inquiryId });

  return (
    <FollowUpPanel
      businessSlug={businessSlug}
      createAction={createAction}
      ctaDescription="Set a reminder for the next customer touchpoint on this inquiry."
      defaultChannel={customerContactMethod}
      defaultReason="Follow up with the customer to keep this inquiry moving."
      defaultTitle={`Follow up with ${customerName}`}
      followUps={followUps}
      plan={businessPlan}
      timezone={businessTimezone}
    />
  );
}
