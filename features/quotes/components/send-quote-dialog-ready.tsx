"use client";

/** Ready step of the send dialog: warnings, message editor, quick actions, auto-follow-up toggle, and send footer. */

import {
  BellRing,
  Check,
  Copy,
  Eye,
  ExternalLink,
  Link2,
  Mail,
  SendHorizontal,
  ShieldCheck,
} from "lucide-react";

import { downloadExport } from "@/components/shared/download-export";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ResponsiveOverlayBody,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from "@/components/ui/responsive-overlay";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type {
  QuoteSendChannel,
} from "@/features/quotes/types";
import {
  formatQuoteMoney,
  quoteSendChannelLabels,
} from "@/features/quotes/utils";
import type { Dispatch, RefObject, SetStateAction } from "react";

import type {
  QuoteSummaryForSend,
  SendQuoteDialogProps,
} from "./send-quote-dialog-types";
export function SendQuoteReadyStep({
  sendError,
  unpricedItemCount,
  confirmationBlocked,
  quote,
  detectedChannel,
  copiedField,
  onCopyMessage,
  onGoToScopeSection,
  editedMessage,
  setEditedMessage,
  previewHref,
  previewData,
  onShowPreview,
  onCopyLink,
  pdfExportHref,
  showRequoOption,
  canAutoFollowUp,
  autoFollowUp,
  setAutoFollowUp,
  autoFollowUpDelay,
  setAutoFollowUpDelay,
  autoFollowUpMax,
  setAutoFollowUpMax,
  autoFollowUpUnavailableNote,
  ackPending,
  isPending,
  acknowledgeAction,
  onAcknowledgePricing,
  disabled,
  sendBlocked,
  onSendWithRequo,
  onMarkAsSent,
  onOpenEmailApp,
  mailtoUrl,
  isEmailContact,
  clickedAction,
  formRef,
}: {
  sendError: string | null;
  unpricedItemCount: number;
  confirmationBlocked: boolean;
  quote: QuoteSummaryForSend;
  detectedChannel: QuoteSendChannel;
  copiedField: string | null;
  onCopyMessage: () => void;
  onGoToScopeSection?: (kind: string) => void;
  editedMessage: string;
  setEditedMessage: Dispatch<SetStateAction<string>>;
  previewHref?: string;
  previewData?: SendQuoteDialogProps["previewData"];
  onShowPreview: () => void;
  onCopyLink: () => void;
  pdfExportHref?: string;
  showRequoOption: boolean;
  canAutoFollowUp: boolean;
  autoFollowUp: boolean;
  setAutoFollowUp: Dispatch<SetStateAction<boolean>>;
  autoFollowUpDelay: number;
  setAutoFollowUpDelay: Dispatch<SetStateAction<number>>;
  autoFollowUpMax: number;
  setAutoFollowUpMax: Dispatch<SetStateAction<number>>;
  autoFollowUpUnavailableNote?: string;
  ackPending: boolean;
  isPending: boolean;
  acknowledgeAction?: SendQuoteDialogProps["acknowledgeAction"];
  onAcknowledgePricing: () => Promise<void>;
  disabled: boolean;
  sendBlocked: boolean;
  onSendWithRequo: () => void;
  onMarkAsSent: () => void;
  onOpenEmailApp: () => void;
  mailtoUrl: string | null;
  isEmailContact: boolean;
  clickedAction: "requo" | "manual" | null;
  formRef: RefObject<HTMLFormElement | null>;
}) {
  const scopeSectionKind = sendError?.match(/scope section "([^"]+)"/i)?.[1];
  const scopeSectionLabel = scopeSectionKind
    ? scopeSectionKind
        .replaceAll("_", " ")
        .replace(/^\w/, (c) => c.toUpperCase())
    : null;

  return (
            <>
              <ResponsiveOverlayHeader>
                <ResponsiveOverlayTitle>Send quote</ResponsiveOverlayTitle>
                <ResponsiveOverlayDescription>
                  Deliver {quote.quoteNumber} to {quote.customerName}.
                </ResponsiveOverlayDescription>
              </ResponsiveOverlayHeader>

              <ResponsiveOverlayBody className="flex flex-col gap-5 pt-1">
                {sendError ? (
                  <Alert variant="destructive">
                    <AlertTitle>Quote not sent</AlertTitle>
                    <AlertDescription>{sendError}</AlertDescription>
                    {scopeSectionKind && scopeSectionLabel && onGoToScopeSection ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-3"
                        onClick={() => onGoToScopeSection(scopeSectionKind)}
                      >
                        Go to {scopeSectionLabel} section
                      </Button>
                    ) : null}
                  </Alert>
                ) : null}

                {unpricedItemCount > 0 ? (
                  <Alert className="border-warning/30 bg-warning/10">
                    <AlertTitle>
                      {unpricedItemCount === 1
                        ? "1 line item still needs pricing review"
                        : `${unpricedItemCount} line items still need pricing review`}
                    </AlertTitle>
                    <AlertDescription>
                      Set a price for every line item before sending this quote.
                      The assistant won&apos;t pick a price for items it
                      can&apos;t match to your saved pricing.
                    </AlertDescription>
                  </Alert>
                ) : null}

                {confirmationBlocked ? (
                  <Alert className="border-warning/30 bg-warning/10">
                    <AlertTitle>Confirm suggested pricing</AlertTitle>
                    <AlertDescription>
                      Some line items were priced from suggested matches that
                      need your confirmation. Review the line items, then confirm
                      the pricing to send this quote.
                    </AlertDescription>
                  </Alert>
                ) : null}

                {/* Quote summary row */}
                <div className="flex items-center justify-between gap-4 rounded-lg border border-border/60 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {quote.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {quoteSendChannelLabels[detectedChannel]} · {quote.customerContactHandle}
                    </p>
                  </div>
                  <p className="shrink-0 text-base font-semibold tracking-tight text-foreground">
                    {formatQuoteMoney(quote.totalInCents, quote.currency)}
                  </p>
                </div>

                {/* Hidden form: the source of the send form data. */}
                <form ref={formRef} className="hidden">
                  {autoFollowUp && showRequoOption && canAutoFollowUp && (
                    <>
                      <input type="hidden" name="autoFollowUp" value="on" />
                      <input type="hidden" name="autoFollowUpDelay" value={String(autoFollowUpDelay)} />
                      <input type="hidden" name="autoFollowUpMax" value={String(autoFollowUpMax)} />
                    </>
                  )}
                </form>

                {/* Message preview */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <p className="meta-label">Message</p>
                    <Button
                      onClick={onCopyMessage}
                      size="xs"
                      type="button"
                      variant="ghost"
                    >
                      {copiedField === "Message" ? (
                        <Check data-icon="inline-start" className="size-3" />
                      ) : (
                        <Copy data-icon="inline-start" className="size-3" />
                      )}
                      {copiedField === "Message" ? "Copied" : "Copy"}
                    </Button>
                  </div>
                  <textarea
                    aria-label="Message"
                    className="control-surface w-full resize-none rounded-lg border px-3.5 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-ring/60 focus-visible:ring-2 focus-visible:ring-ring/40"
                    onChange={(e) => setEditedMessage(e.target.value)}
                    rows={3}
                    value={editedMessage}
                  />
                </div>

                {/* Quick actions row */}
                <div className="flex items-center gap-2">
                  {previewHref ? (
                    <Button asChild className="flex-1" size="sm" variant="outline">
                      <a href={previewHref} target="_blank" rel="noopener noreferrer">
                        <Eye data-icon="inline-start" className="size-3.5" />
                        Preview
                      </a>
                    </Button>
                  ) : previewData ? (
                    <Button
                      className="flex-1"
                      onClick={() => onShowPreview()}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      <Eye data-icon="inline-start" className="size-3.5" />
                      Preview
                    </Button>
                  ) : null}

                  <Button
                    className="flex-1"
                    onClick={onCopyLink}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {copiedField === "Link" ? (
                      <Check data-icon="inline-start" className="size-3.5" />
                    ) : (
                      <Link2 data-icon="inline-start" className="size-3.5" />
                    )}
                    {copiedField === "Link" ? "Copied" : "Copy link"}
                  </Button>

                  {pdfExportHref ? (
                    <Button asChild className="flex-1" size="sm" variant="outline">
                      <a
                        href={pdfExportHref}
                        onClick={(event) => {
                          event.preventDefault();
                          void downloadExport(pdfExportHref);
                        }}
                      >
                        <ExternalLink data-icon="inline-start" className="size-3.5" />
                        PDF
                      </a>
                    </Button>
                  ) : null}
                </div>

                {/* Auto follow-up toggle (only for Requo email sends) */}
                {showRequoOption && canAutoFollowUp ? (
                  <div className="rounded-lg border border-border/60 px-4 py-3">
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <div className="flex items-center gap-2">
                        <BellRing className="size-4 text-muted-foreground" />
                        <span className="text-sm font-medium text-foreground">
                          Auto follow-up
                        </span>
                      </div>
                      <Checkbox
                        checked={autoFollowUp}
                        onCheckedChange={(checked) => setAutoFollowUp(checked === true)}
                      />
                    </label>
                    {autoFollowUp ? (
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        Send a reminder email after{" "}
                        <select
                          aria-label="Auto follow-up delay"
                          className="inline-block rounded border border-border bg-muted px-1.5 py-0.5 text-xs"
                          onChange={(e) => setAutoFollowUpDelay(Number(e.target.value))}
                          value={autoFollowUpDelay}
                        >
                          <option value={1}>1 day</option>
                          <option value={2}>2 days</option>
                          <option value={3}>3 days</option>
                          <option value={5}>5 days</option>
                          <option value={7}>7 days</option>
                        </select>
                        {" "}with no reply, up to{" "}
                        <select
                          aria-label="Auto follow-up maximum attempts"
                          className="inline-block rounded border border-border bg-muted px-1.5 py-0.5 text-xs"
                          onChange={(e) => setAutoFollowUpMax(Number(e.target.value))}
                          value={autoFollowUpMax}
                        >
                          <option value={1}>1 time</option>
                          <option value={2}>2 times</option>
                          <option value={3}>3 times</option>
                        </select>
                        . Stops when the customer views or responds.
                      </p>
                    ) : null}
                  </div>
                ) : showRequoOption && autoFollowUpUnavailableNote ? (
                  <p className="text-xs text-muted-foreground">
                    {autoFollowUpUnavailableNote}
                  </p>
                ) : null}
              </ResponsiveOverlayBody>

              <ResponsiveOverlayFooter className="flex-col gap-2 sm:flex-col">
                {confirmationBlocked && acknowledgeAction ? (
                  <Button
                    className="w-full"
                    disabled={ackPending || isPending}
                    onClick={onAcknowledgePricing}
                    type="button"
                    variant="secondary"
                  >
                    {ackPending ? (
                      <Spinner data-icon="inline-start" aria-hidden="true" />
                    ) : (
                      <ShieldCheck data-icon="inline-start" />
                    )}
                    {ackPending
                      ? "Confirming..."
                      : "I've reviewed the suggested prices"}
                  </Button>
                ) : null}
                {/* Primary send action */}
                {showRequoOption ? (
                  <>
                    <Button
                      className="w-full"
                      disabled={disabled || isPending || sendBlocked}
                      onClick={onSendWithRequo}
                      type="button"
                    >
                      {isPending && clickedAction === "requo" ? (
                        <Spinner data-icon="inline-start" aria-hidden="true" />
                      ) : (
                        <SendHorizontal data-icon="inline-start" />
                      )}
                      {isPending && clickedAction === "requo" ? "Sending..." : "Send now"}
                    </Button>
                    <div className="flex w-full items-center gap-2">
                      {isEmailContact && mailtoUrl ? (
                        <Button
                          asChild
                          className="flex-1"
                          onClick={onOpenEmailApp}
                          variant="outline"
                        >
                          <a href={mailtoUrl} target="_blank" rel="noopener noreferrer">
                            <Mail data-icon="inline-start" />
                            Email app
                          </a>
                        </Button>
                      ) : null}
                      <Button
                        className="flex-1"
                        disabled={disabled || isPending || sendBlocked}
                        onClick={onMarkAsSent}
                        type="button"
                        variant="outline"
                      >
                        {isPending && clickedAction === "manual" ? (
                          <Spinner data-icon="inline-start" aria-hidden="true" />
                        ) : (
                          <Check data-icon="inline-start" />
                        )}
                        {isPending && clickedAction === "manual" ? "Sending..." : "I'll send it myself"}
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="flex w-full items-center gap-2">
                    {isEmailContact && mailtoUrl ? (
                      <Button
                        asChild
                        className="flex-1"
                        onClick={onOpenEmailApp}
                      >
                        <a href={mailtoUrl} target="_blank" rel="noopener noreferrer">
                          <Mail data-icon="inline-start" />
                          Open email app
                        </a>
                      </Button>
                    ) : null}
                    <Button
                      className="flex-1"
                      disabled={disabled || isPending || sendBlocked}
                      onClick={onMarkAsSent}
                      type="button"
                      variant={isEmailContact && mailtoUrl ? "outline" : "default"}
                    >
                      {isPending && clickedAction === "manual" ? (
                        <Spinner data-icon="inline-start" aria-hidden="true" />
                      ) : (
                        <Check data-icon="inline-start" />
                      )}
                      {isPending && clickedAction === "manual" ? "Sending..." : "I'll send it myself"}
                    </Button>
                  </div>
                )}
              </ResponsiveOverlayFooter>
            </>
  );
}
