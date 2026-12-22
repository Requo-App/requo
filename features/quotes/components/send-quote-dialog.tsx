"use client";

import { useRef, useState, useTransition, useOptimistic } from "react";
import {
  SendHorizontal,
} from "lucide-react";
import { toast } from "@/components/shared/notify";

import { Button } from "@/components/ui/button";
import { mobileNavbarIconButtonClassName } from "@/components/shell/mobile-header-slot";
import { cn } from "@/lib/utils";
import {
  ResponsiveOverlay,
  ResponsiveOverlayContent,
  ResponsiveOverlayTrigger,
} from "@/components/ui/responsive-overlay";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type {
  QuoteSendActionState,
  QuoteSendChannel,
} from "@/features/quotes/types";
import {
  buildMailtoUrl,
  generateQuoteEmailBody,
  generateQuoteEmailSubject,
  generateQuoteFollowUpMessage,
  getChannelMessage,
  getDefaultSendChannel,
} from "@/features/quotes/utils";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import { SendQuotePreviewStep } from "./send-quote-dialog-preview";
import { SendQuoteReadyStep } from "./send-quote-dialog-ready";
import { SendQuoteSentStep } from "./send-quote-dialog-sent";
import type { SendQuoteDialogProps } from "./send-quote-dialog-types";

/* -------------------------------------------------------------------------- */

const initialSendState: QuoteSendActionState = {};

/* -------------------------------------------------------------------------- */

export function SendQuoteDialog({
  sendAction,
  logEventAction,
  createFollowUpAction,
  quote,
  customerQuoteUrl,
  businessName,
  isRequoEmailAvailable,
  pdfExportHref,
  disabled = false,
  canAutoFollowUp = false,
  autoFollowUpUnavailableNote,
  unpricedItemCount = 0,
  needsAiConfirmation = false,
  acknowledgeAction,
  previewData,
  previewHref,
  compactOnMobile = false,
}: SendQuoteDialogProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"ready" | "sending" | "sent">("ready");
  const [optimisticStep, setOptimisticStep] = useOptimistic(
    step,
    (_current, next: "ready" | "sending" | "sent") => next,
  );
  const [showPreview, setShowPreview] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  // Tracks dialog state for the send success path: an owner can dismiss the
  // dialog while the send is in flight, and the page must still refresh once
  // the action resolves.
  const openRef = useRef(false);
  const sendSucceededRef = useRef(false);
  const { scheduleRefresh } = useDeferredRefresh();
  const [sendSuccessMessage, setSendSuccessMessage] = useState<string | undefined>();
  const [sendError, setSendError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [, startLogging] = useTransition();

  const detectedChannel = getDefaultSendChannel(quote.customerContactMethod);
  const [selectedChannel, setSelectedChannel] =
    useState<QuoteSendChannel>(detectedChannel);
  const [aiAcknowledged, setAiAcknowledged] = useState(false);
  const [ackPending, setAckPending] = useState(false);
  const confirmationBlocked = needsAiConfirmation && !aiAcknowledged;
  const sendBlocked = unpricedItemCount > 0 || confirmationBlocked;
  const templateInput = {
    customerName: quote.customerName,
    businessName,
    quoteLink: customerQuoteUrl ?? "",
  };
  const primaryMessage = getChannelMessage(detectedChannel, templateInput);
  const [editedMessage, setEditedMessage] = useState(primaryMessage);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [autoFollowUp, setAutoFollowUp] = useState(false);
  const [autoFollowUpDelay, setAutoFollowUpDelay] = useState(3);
  const [autoFollowUpMax, setAutoFollowUpMax] = useState(2);

  const isEmailContact = detectedChannel === "email";
  const showRequoOption =
    isRequoEmailAvailable && isEmailContact && quote.customerEmail;

  function handleOpenChange(next: boolean) {
    if (next && document.documentElement.dataset.quoteEditorDirty === "true") {
      toast.error("Save your quote changes before sending.");
      // Draw the eye to the floating save bar that holds the fix.
      const bar = document.querySelector<HTMLElement>(
        "[data-floating-form-actions]",
      );
      if (bar) {
        bar.classList.add("ring-2", "ring-destructive/60");
        window.setTimeout(
          () => bar.classList.remove("ring-2", "ring-destructive/60"),
          2000,
        );
      }
      return;
    }
    if (next) {
      setStep("ready");
      setSendSuccessMessage(undefined);
      setSendError(null);
      setShowPreview(false);
      setSelectedChannel(detectedChannel);
      setEditedMessage(getChannelMessage(detectedChannel, templateInput));
      setCopiedField(null);
      setAiAcknowledged(false);
      sendSucceededRef.current = false;
    } else if (step === "sent" || sendSucceededRef.current) {
      scheduleRefresh();
    }
    openRef.current = next;
    setOpen(next);
  }

  const displayStep = optimisticStep;

  /* --- Copy helpers --- */

  async function copyText(text: string, label: string, eventType?: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied.`);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 2000);
      if (eventType) {
        startLogging(async () => {
          await logEventAction(eventType, selectedChannel);
        });
      }
    } catch {
      toast.error(`Couldn't copy ${label.toLowerCase()}.`);
    }
  }

  function handleGoToScopeSection(kind: string) {
    handleOpenChange(false);
    window.requestAnimationFrame(() => {
      const el = document.getElementById(`quote-scope-${kind}`);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-destructive/60");
      window.setTimeout(
        () => el.classList.remove("ring-2", "ring-destructive/60"),
        2500,
      );
    });
  }

  function handleCopyLink() {
    if (!customerQuoteUrl) return;
    void copyText(customerQuoteUrl, "Link", "copied_link");
  }

  function handleCopyMessage() {
    void copyText(editedMessage, "Message", "copied_message");
  }

  function handleCopyFollowUp() {
    const followUpMsg = generateQuoteFollowUpMessage(templateInput);
    void copyText(followUpMsg, "Follow-up", "copied_followup");
  }

  function handleOpenEmailApp() {
    if (!quote.customerEmail || !customerQuoteUrl) return;
    startLogging(async () => {
      await logEventAction("opened_email_app", "email");
    });
  }

  const [clickedAction, setClickedAction] = useState<"requo" | "manual" | null>(null);

  function buildSendFormData(deliveryMethod: "requo" | "manual") {
    const formData = new FormData(formRef.current ?? undefined);
    formData.set("deliveryMethod", deliveryMethod);
    return formData;
  }

  async function submitSend(deliveryMethod: "requo" | "manual") {
    if (isPending) return;

    startTransition(async () => {
      setSendError(null);
      setOptimisticStep("sending");

      try {
        const result = await sendAction(
          initialSendState,
          buildSendFormData(deliveryMethod),
        );

        if (result.error) {
          setSendError(result.error);
          toast.error(result.error);
          return;
        }

        if (!result.success) {
          const message =
            "We couldn't confirm that the quote was sent. Try again.";
          setSendError(message);
          toast.error(message);
          return;
        }

        setSendSuccessMessage(result.success);
        sendSucceededRef.current = true;
        setStep("sent");

        // If the dialog was dismissed while this send was in flight, nothing
        // will close it again — refresh now so the quote status is current.
        if (!openRef.current) {
          scheduleRefresh();
        }
      } catch {
        const message = "We couldn't send that quote right now.";
        setSendError(message);
        toast.error(message);
      }
    });
  }

  function handleSendWithRequo() {
    if (disabled || isPending) return;
    if (confirmationBlocked) {
      toast.error(
        "Review the suggested prices and confirm them before sending.",
      );
      return;
    }
    if (unpricedItemCount > 0) {
      toast.error(
        unpricedItemCount === 1
          ? "1 line item still needs pricing. Set a price before sending."
          : `${unpricedItemCount} line items still need pricing. Set prices before sending.`,
      );
      return;
    }
    setClickedAction("requo");
    submitSend("requo");
  }

  function handleMarkAsSent() {
    if (disabled || isPending) return;
    if (confirmationBlocked) {
      toast.error(
        "Review the suggested prices and confirm them before sending.",
      );
      return;
    }
    if (unpricedItemCount > 0) {
      toast.error(
        unpricedItemCount === 1
          ? "1 line item still needs pricing. Set a price before sending."
          : `${unpricedItemCount} line items still need pricing. Set prices before sending.`,
      );
      return;
    }
    setClickedAction("manual");
    submitSend("manual");
  }

  async function handleAcknowledgePricing() {
    if (!acknowledgeAction || ackPending) return;

    setAckPending(true);
    try {
      const result = await acknowledgeAction({}, new FormData());
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setAiAcknowledged(true);
      toast.success(result.success ?? "Pricing reviewed and confirmed.");
      scheduleRefresh();
    } finally {
      setAckPending(false);
    }
  }

  /* --- Mailto URL --- */

  const mailtoUrl =
    quote.customerEmail && customerQuoteUrl
      ? buildMailtoUrl({
          to: quote.customerEmail,
          subject: generateQuoteEmailSubject(businessName),
          body: generateQuoteEmailBody(templateInput),
        })
      : null;

  /* --- Render --- */

  if (!customerQuoteUrl) {
    return (
      <Alert>
        <AlertTitle>Customer link unavailable</AlertTitle>
        <AlertDescription>
          The secure customer link couldn&apos;t be recovered. Sending is
          temporarily unavailable.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <ResponsiveOverlay open={open} onOpenChange={handleOpenChange}>
      <ResponsiveOverlayTrigger asChild>
        <Button
          disabled={disabled}
          type="button"
          size={compactOnMobile ? "sm" : undefined}
          className={compactOnMobile ? cn(mobileNavbarIconButtonClassName) : undefined}
          aria-label={compactOnMobile ? "Send quote" : undefined}
          title={compactOnMobile ? "Send quote" : undefined}
        >
          <SendHorizontal data-icon="inline-start" />
          {compactOnMobile ? (
            <span className="hidden lg:inline">Send</span>
          ) : (
            "Send"
          )}
        </Button>
      </ResponsiveOverlayTrigger>

      <ResponsiveOverlayContent className="sm:max-w-md">
        {displayStep === "ready" && showPreview && previewData ? (
          <SendQuotePreviewStep
            customerName={quote.customerName}
            onBack={() => setShowPreview(false)}
            previewData={previewData}
          />
        ) : displayStep !== "sent" ? (
          <SendQuoteReadyStep
            ackPending={ackPending}
            acknowledgeAction={acknowledgeAction}
            autoFollowUp={autoFollowUp}
            autoFollowUpDelay={autoFollowUpDelay}
            autoFollowUpMax={autoFollowUpMax}
            autoFollowUpUnavailableNote={autoFollowUpUnavailableNote}
            canAutoFollowUp={canAutoFollowUp}
            clickedAction={clickedAction}
            confirmationBlocked={confirmationBlocked}
            copiedField={copiedField}
            detectedChannel={detectedChannel}
            disabled={disabled}
            editedMessage={editedMessage}
            formRef={formRef}
            isEmailContact={isEmailContact}
            isPending={isPending}
            mailtoUrl={mailtoUrl}
            onAcknowledgePricing={handleAcknowledgePricing}
            onCopyLink={handleCopyLink}
            onCopyMessage={handleCopyMessage}
            onGoToScopeSection={handleGoToScopeSection}
            onMarkAsSent={handleMarkAsSent}
            onOpenEmailApp={handleOpenEmailApp}
            onSendWithRequo={handleSendWithRequo}
            onShowPreview={() => setShowPreview(true)}
            pdfExportHref={pdfExportHref}
            previewData={previewData}
            previewHref={previewHref}
            quote={quote}
            sendBlocked={sendBlocked}
            sendError={sendError}
            setAutoFollowUp={setAutoFollowUp}
            setAutoFollowUpDelay={setAutoFollowUpDelay}
            setAutoFollowUpMax={setAutoFollowUpMax}
            setEditedMessage={setEditedMessage}
            showRequoOption={Boolean(showRequoOption)}
            unpricedItemCount={unpricedItemCount}
          />
        ) : (
          <SendQuoteSentStep
            createFollowUpAction={createFollowUpAction}
            onCopyFollowUp={handleCopyFollowUp}
            onDone={() => handleOpenChange(false)}
            quote={quote}
            selectedChannel={selectedChannel}
            sendSuccessMessage={sendSuccessMessage}
          />
        )}
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  );
}
