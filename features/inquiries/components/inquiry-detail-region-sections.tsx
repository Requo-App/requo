/** Inquiry detail sections: overview, intake completion, contact, and related quotes. */
import Link from "next/link";
import {
  AtSign,
  Briefcase,
  CalendarClock,
  Mail,
  MessageSquare,
  ReceiptText,
  Tag,
  Wallet,
} from "lucide-react";

import {
  DashboardEmptyState,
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
import { InfoTile } from "@/components/shared/info-tile";
import {
  getCustomSubmittedFields,
  systemFieldDefaultLabels,
} from "@/features/inquiries/form-config";
import { CopyEmailButton } from "@/features/inquiries/components/copy-email-button";
import { InquiryIntakeCompletion } from "@/features/inquiries/components/inquiry-intake-completion";
import {
  getInquiryIntakeGapsForBusiness,
} from "@/features/inquiries/queries";
import {
  formatInquiryBudget,
  formatInquiryDate,
  getInquirySourceLabel,
} from "@/features/inquiries/utils";
import {
  type DashboardInquiryDetailCore,
  type DashboardInquiryRelatedQuotes,
} from "@/features/inquiries/types";
import { formatQuoteMoney } from "@/features/quotes/utils";
import { QuoteStatusBadge } from "@/features/quotes/components/quote-status-badge";
import type { QuoteStatus } from "@/features/quotes/types";
import {
  getBusinessNewQuotePath,
  getBusinessQuotePath,
  getBusinessServicePath,
} from "@/features/businesses/routes";
import { Button } from "@/components/ui/button";

/* -------------------------------------------------------------------------- */
/*  Sections                                                                  */
/* -------------------------------------------------------------------------- */

export function InquiryOverviewSection({
  businessSlug,
  customFields,
  inquiry,
}: {
  businessSlug: string;
  customFields: ReturnType<typeof getCustomSubmittedFields>;
  inquiry: DashboardInquiryDetailCore;
}) {
  return (
    <DashboardSection
      contentClassName="flex flex-col gap-4"
      description="What the customer is asking for."
      title="Inquiry overview"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <InfoTile
          icon={Briefcase}
          label="Service"
          value={
            inquiry.serviceSlug ? (
              <Link
                href={getBusinessServicePath(
                  businessSlug,
                  inquiry.serviceSlug,
                )}
                className="hover:underline"
              >
                {inquiry.serviceName ??
                  getInquirySourceLabel(inquiry.source)}
              </Link>
            ) : (
              inquiry.serviceName ??
              getInquirySourceLabel(inquiry.source)
            )
          }
        />
        <InfoTile
          icon={Wallet}
          label={systemFieldDefaultLabels.budgetText}
          value={formatInquiryBudget(inquiry.budgetText)}
        />
        <InfoTile
          icon={CalendarClock}
          label={systemFieldDefaultLabels.requestedDeadline}
          value={
            inquiry.requestedDeadline
              ? formatInquiryDate(inquiry.requestedDeadline)
              : "No deadline"
          }
        />
        <InfoTile
          icon={Tag}
          label="Source"
          value={getInquirySourceLabel(inquiry.source)}
        />
      </div>

      {inquiry.subject &&
      inquiry.subject !== (inquiry.serviceName ?? "") ? (
        <div className="soft-panel shadow-none">
          <p className="meta-label">Subject</p>
          <p className="mt-2 text-sm leading-6 text-foreground">
            {inquiry.subject}
          </p>
        </div>
      ) : null}

      <div className="soft-panel flex flex-col gap-3 shadow-none">
        <div className="flex items-center gap-2">
          <MessageSquare
            aria-hidden="true"
            className="size-4 text-muted-foreground"
          />
          <p className="meta-label">{systemFieldDefaultLabels.details}</p>
        </div>
        <TruncatedTextWithTooltip
          className="whitespace-pre-wrap text-sm leading-6 text-foreground"
          lines={6}
          text={inquiry.details}
        />
      </div>

      {customFields.length ? (
        <Sheet>
          <SheetTrigger asChild>
            <Button className="w-full sm:w-fit" type="button" variant="outline">
              View additional details
            </Button>
          </SheetTrigger>
          <SheetContent
            className="w-full data-[side=right]:sm:max-w-2xl data-[side=right]:lg:max-w-3xl data-[side=right]:xl:max-w-4xl"
            motionPreset="sidebar"
          >
            <SheetHeader>
              <SheetTitle>Additional details</SheetTitle>
              <SheetDescription>
                Custom fields submitted with this inquiry.
              </SheetDescription>
            </SheetHeader>
            <SheetBody className="min-h-0 flex-1">
              <ScrollArea className="h-full pr-4">
                <div className="grid gap-3 xl:grid-cols-2">
                  {customFields.map((field) => (
                    <InfoTile
                      key={field.id}
                      label={
                        <span className="break-words">{field.label}</span>
                      }
                      value={field.displayValue}
                    />
                  ))}
                </div>
              </ScrollArea>
            </SheetBody>
          </SheetContent>
        </Sheet>
      ) : null}
    </DashboardSection>
  );
}

export async function InquiryIntakeCompletionRegion({
  action,
  businessId,
  inquiryId,
}: {
  action: React.ComponentProps<typeof InquiryIntakeCompletion>["action"];
  businessId: string;
  inquiryId: string;
}) {
  const gaps = await getInquiryIntakeGapsForBusiness({ businessId, inquiryId });

  if (!gaps.length) {
    return null;
  }

  return <InquiryIntakeCompletion action={action} gaps={gaps} />;
}

export function InquiryContactSection({
  customerContactEmail,
  inquiry,
  preferredContactLabel,
  showPreferredContact,
}: {
  customerContactEmail: string | null;
  inquiry: DashboardInquiryDetailCore;
  preferredContactLabel: string;
  showPreferredContact: boolean;
}) {
  return (
    <DashboardSection
      contentClassName="grid gap-3 sm:grid-cols-2"
      footer={
        customerContactEmail ? (
          <>
            <Button asChild variant="outline">
              <a href={`mailto:${customerContactEmail}`}>Email customer</a>
            </Button>
            <CopyEmailButton email={customerContactEmail} />
          </>
        ) : null
      }
      title="Customer contact"
    >
      <InfoTile
        className={showPreferredContact ? undefined : "sm:col-span-2"}
        icon={Mail}
        label="Email"
        valueClassName="break-all"
        value={
          customerContactEmail ? (
            <TruncatedTextWithTooltip
              className="underline-offset-4 hover:underline"
              href={`mailto:${customerContactEmail}`}
              text={customerContactEmail}
            />
          ) : (
            "Not provided"
          )
        }
      />

      {showPreferredContact ? (
        <InfoTile
          icon={AtSign}
          label={preferredContactLabel}
          value={inquiry.customerContactHandle}
          valueClassName="break-all"
        />
      ) : null}
    </DashboardSection>
  );
}

export function InquiryRelatedQuotesSection({
  businessSlug,
  canGenerateQuote,
  currency,
  inquiryId,
  relatedQuotes,
}: {
  businessSlug: string;
  canGenerateQuote: boolean;
  currency: string;
  inquiryId: string;
  relatedQuotes: DashboardInquiryRelatedQuotes | null;
}) {
  return (
    <DashboardSection
      contentClassName="flex flex-col gap-4"
      description="Quotes linked to this inquiry."
      footer={
        canGenerateQuote ? (
          <Button asChild variant="outline">
            <Link href={getBusinessNewQuotePath(businessSlug, inquiryId)}>
              <ReceiptText data-icon="inline-start" />
              Create new quote
            </Link>
          </Button>
        ) : null
      }
      title={relatedQuotes ? `Related quotes (${relatedQuotes.count})` : "Related quotes"}
    >
      {relatedQuotes ? (
        <div className="flex flex-col gap-3">
          {relatedQuotes.all.map((quote) => (
            <Link
              key={quote.id}
              href={getBusinessQuotePath(businessSlug, quote.id)}
              className="soft-panel flex items-center justify-between gap-3 shadow-none transition-colors hover:bg-accent/50"
            >
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-sm font-medium text-foreground truncate">
                  {quote.quoteNumber ?? quote.id}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatQuoteMoney(quote.totalInCents, currency)}
                  {" · "}
                  {formatInquiryDate(quote.createdAt)}
                </span>
              </div>
              <QuoteStatusBadge status={quote.status as QuoteStatus} />
            </Link>
          ))}
        </div>
      ) : (
        <DashboardEmptyState
          description="Create a quote from this inquiry."
          icon={ReceiptText}
          title="No related quotes yet"
          variant="section"
        />
      )}
    </DashboardSection>
  );
}
