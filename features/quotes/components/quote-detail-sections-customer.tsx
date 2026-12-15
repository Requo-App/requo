/**
 * Customer-facing sections for the quote detail page: customer view,
 * acceptance record, and customer contact.
 *
 * Extracted from `quote-detail-sections.tsx`, which remains the public
 * entry point and re-exports the public surface.
 */
import Link from "next/link";
import { AtSign, ExternalLink, Mail } from "lucide-react";

import {
  DashboardSection,
} from "@/components/shared/dashboard-layout";
import { InfoTile } from "@/components/shared/info-tile";
import { TruncatedTextWithTooltip } from "@/components/shared/truncated-text-with-tooltip";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  getContactHandleUrl,
} from "@/features/inquiries/utils";
import { CopyQuoteLinkButton } from "@/features/quotes/components/copy-quote-link-button";
import { QuoteReminderBadge } from "@/features/quotes/components/quote-reminder-badge";
import type { QuoteReminderKind } from "@/features/quotes/types";
import type {
  DashboardQuoteDetailCore,
} from "@/features/quotes/types";
import { formatQuoteDateTime } from "@/features/quotes/utils";
import { cn } from "@/lib/utils";

export function QuoteCustomerViewSection({
  customerQuotePath,
  customerQuoteUrl,
  customerViewCopy,
  quote,
  visibleQuoteReminders,
}: {
  customerQuotePath: string | null;
  customerQuoteUrl: string | null;
  customerViewCopy: { title: string };
  quote: DashboardQuoteDetailCore;
  visibleQuoteReminders: QuoteReminderKind[];
}) {
  return (
    <DashboardSection
      contentClassName="flex flex-col gap-3"
      description="Share, open, and track the secure quote page."
      title="Customer view"
    >
      {customerQuoteUrl ? (
        <>
          <div className={cn(
            "rounded-xl border px-4 py-4 shadow-none",
            quote.status === "accepted" && "border-success/30 bg-success/10",
            quote.status === "rejected" && "border-destructive/30 bg-destructive/10",
            quote.status !== "accepted" && quote.status !== "rejected" && "soft-panel",
          )}>
            <p className="text-sm font-medium text-foreground">
              {customerViewCopy.title}
            </p>
            <div className="mt-2 flex flex-col gap-1 text-xs text-muted-foreground">
              {quote.sentAt ? (
                <span>Sent {formatQuoteDateTime(quote.sentAt)}</span>
              ) : null}
              <span>
                {quote.publicViewedAt
                  ? `Viewed ${formatQuoteDateTime(quote.publicViewedAt)}`
                  : "Not viewed yet"}
              </span>
              {quote.customerRespondedAt ? (
                <span>Responded {formatQuoteDateTime(quote.customerRespondedAt)}</span>
              ) : null}
            </div>
          </div>

          {quote.customerResponseMessage ? (
            <div className="soft-panel shadow-none">
              <p className="meta-label">Customer message</p>
              <TruncatedTextWithTooltip
                className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground"
                lines={4}
                text={quote.customerResponseMessage}
              />
            </div>
          ) : null}

          {visibleQuoteReminders.length ? (
            <div className="flex flex-wrap gap-2">
              {visibleQuoteReminders.map((reminder) => (
                <QuoteReminderBadge key={reminder} kind={reminder} />
              ))}
            </div>
          ) : null}

          {customerQuotePath ? (
            <div className="flex items-center gap-2">
              <CopyQuoteLinkButton url={customerQuoteUrl} />
              <Button asChild size="sm" variant="ghost">
                <Link href={customerQuotePath} target="_blank">
                  Open
                  <ExternalLink data-icon="inline-end" />
                </Link>
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <Alert>
          <AlertTitle>Customer link unavailable</AlertTitle>
          <AlertDescription>
            Requo couldn&apos;t recover the secure customer link for this quote,
            so public sharing is temporarily unavailable.
          </AlertDescription>
        </Alert>
      )}
    </DashboardSection>
  );
}

export function QuoteAcceptanceSection({
  acceptance,
  quote,
}: {
  acceptance: {
    signerName: string;
    signerEmail: string | null;
    acceptanceMethod: string;
    acceptanceText: string;
    quoteVersion: number;
    snapshotHash: string;
    acceptedAt: Date;
  } | null;
  quote: DashboardQuoteDetailCore;
}) {
  if (!acceptance) {
    return (
      <DashboardSection
        contentClassName="flex flex-col gap-3"
        description="Acceptance record for this quote."
        title="Acceptance"
      >
        <p className="text-sm text-muted-foreground">
          Accepted{quote.acceptedAt ? ` ${formatQuoteDateTime(quote.acceptedAt)}` : ""} (legacy
          record — signer details were not captured).
        </p>
      </DashboardSection>
    );
  }

  return (
    <DashboardSection
      contentClassName="grid gap-3 sm:grid-cols-2"
      description="Immutable record of what the customer accepted."
      title="Acceptance"
    >
      <InfoTile label="Accepted by" value={acceptance.signerName} />
      <InfoTile label="Accepted on" value={formatQuoteDateTime(acceptance.acceptedAt)} />
      <InfoTile label="Accepted version" value={`v${acceptance.quoteVersion}`} />
      {quote.completedAt ? (
        <InfoTile
          className="sm:col-span-2"
          label="Work completed"
          value={formatQuoteDateTime(quote.completedAt)}
        />
      ) : null}
      {acceptance.signerEmail ? (
        <InfoTile className="sm:col-span-2" label="Signer email" value={acceptance.signerEmail} valueClassName="break-all" />
      ) : null}
      <div className="sm:col-span-2">
        <InfoTile label="Snapshot hash" value={`${acceptance.snapshotHash.slice(0, 16)}…`} valueClassName="break-all font-mono text-xs" />
      </div>
    </DashboardSection>
  );
}

export function QuoteContactSection({
  quote,
  quoteContactEmail,
  quotePreferredContactLabel,
  showQuotePreferredContact,
}: {
  quote: DashboardQuoteDetailCore;
  quoteContactEmail: string | null;
  quotePreferredContactLabel: string;
  showQuotePreferredContact: boolean;
}) {
  return (
    <DashboardSection
      contentClassName="grid gap-3 sm:grid-cols-2"
      description="Saved customer channel for sending and follow-up."
      title="Customer contact"
    >
      <InfoTile
        className={showQuotePreferredContact ? undefined : "sm:col-span-2"}
        icon={Mail}
        label="Email"
        value={
          quoteContactEmail ? (
            <TruncatedTextWithTooltip
              className="underline-offset-4 hover:underline"
              href={`mailto:${quoteContactEmail}`}
              text={quoteContactEmail}
            />
          ) : (
            "Not provided"
          )
        }
        valueClassName="break-all"
      />
      {showQuotePreferredContact ? (
        <InfoTile
          icon={AtSign}
          label={quotePreferredContactLabel}
          value={
            getContactHandleUrl(quote.customerContactMethod, quote.customerContactHandle) ? (
              <a
                className="text-primary-ink underline-offset-4 hover:underline break-all"
                href={getContactHandleUrl(quote.customerContactMethod, quote.customerContactHandle)!}
                rel="noopener noreferrer"
                target="_blank"
              >
                {quote.customerContactHandle}
              </a>
            ) : (
              quote.customerContactHandle
            )
          }
          valueClassName="break-all"
        />
      ) : null}
    </DashboardSection>
  );
}
