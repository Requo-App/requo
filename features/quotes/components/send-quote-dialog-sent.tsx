"use client";

/** Sent confirmation step of the send dialog (with follow-up prompt slot). */

import {
  Check,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  ResponsiveOverlayBody,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from "@/components/ui/responsive-overlay";
import type {
  QuoteSendChannel,
} from "@/features/quotes/types";
import { QuoteFollowUpPrompt } from "./send-quote-dialog-follow-up";
import type {
  QuoteSummaryForSend,
  SendQuoteDialogProps,
} from "./send-quote-dialog-types";
export function SendQuoteSentStep({
  sendSuccessMessage,
  createFollowUpAction,
  onCopyFollowUp,
  quote,
  selectedChannel,
  onDone,
}: {
  sendSuccessMessage: string | undefined;
  createFollowUpAction?: SendQuoteDialogProps["createFollowUpAction"];
  onCopyFollowUp: () => void;
  quote: QuoteSummaryForSend;
  selectedChannel: QuoteSendChannel;
  onDone: () => void;
}) {
  return (
            <>
              <ResponsiveOverlayHeader>
                <ResponsiveOverlayTitle>Quote sent</ResponsiveOverlayTitle>
                <ResponsiveOverlayDescription>
                  {sendSuccessMessage ?? `${quote.quoteNumber} marked as sent.`}
                </ResponsiveOverlayDescription>
              </ResponsiveOverlayHeader>

              <ResponsiveOverlayBody className="flex flex-col gap-5">
                <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15">
                    <Check className="size-4 text-primary-ink" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      Tracking is active
                    </p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      Requo will notify you when the customer views, accepts, or
                      declines this quote.
                    </p>
                  </div>
                </div>

                {createFollowUpAction ? (
                  <QuoteFollowUpPrompt
                    action={createFollowUpAction}
                    onCopyFollowUp={onCopyFollowUp}
                    quote={quote}
                    selectedChannel={selectedChannel}
                  />
                ) : null}
              </ResponsiveOverlayBody>

              <ResponsiveOverlayFooter>
                <Button className="w-full" onClick={() => onDone()} type="button">
                  Done
                </Button>
              </ResponsiveOverlayFooter>
            </>
  );
}
