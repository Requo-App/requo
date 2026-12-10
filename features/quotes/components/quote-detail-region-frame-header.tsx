"use client";

import Link from "next/link";
import { Receipt } from "lucide-react";
import { Suspense } from "react";

import { DashboardDetailHeader } from "@/components/shared/dashboard-layout";
import { Button } from "@/components/ui/button";
import {
  MobileHeaderSlot,
  mobileNavbarIconButtonClassName,
} from "@/components/shell/mobile-header-slot";
import { CopyQuoteLinkButton } from "@/features/quotes/components/copy-quote-link-button";
import { QuoteManageDropdown } from "@/features/quotes/components/quote-manage-dropdown";
import { QuoteRecordStateBadge } from "@/features/quotes/components/quote-record-state-badge";
import { QuoteStatusBadge } from "@/features/quotes/components/quote-status-badge";
import {
  getBusinessInvoicePath,
  getBusinessNewInvoicePath,
  getBusinessQuoteExportPath,
  getBusinessQuotesPath,
} from "@/features/businesses/routes";
import { formatQuoteDate } from "@/features/quotes/utils";

import { QuoteHeaderActionsFallback, QuoteHeaderFeedActionsRegion } from "./quote-detail-region-header";
import type { QuoteDetailRegionData } from "./quote-detail-region-data";

/** Quote detail header: identity, status badges, invoice/preview/manage actions. */
export function QuoteDetailHeader({
  quote,
  isArchived,
  businessSlug,
  linkedInvoice,
  customerQuoteUrl,
  sendDialogContext,
  businessContactEmail,
  archiveAction,
  deleteDraftAction,
  restoreArchivedAction,
  voidAction,
  completeAction,
  canSaveAsTemplate,
  saveAsTemplate,
}: Pick<
  QuoteDetailRegionData,
  | "archiveAction"
  | "businessContactEmail"
  | "businessSlug"
  | "canSaveAsTemplate"
  | "completeAction"
  | "customerQuoteUrl"
  | "deleteDraftAction"
  | "isArchived"
  | "linkedInvoice"
  | "quote"
  | "restoreArchivedAction"
  | "saveAsTemplate"
  | "sendDialogContext"
  | "voidAction"
>) {
  return (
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
  );
}
