"use client";

/** Follow-up detail dialog with complete/skip actions and history. */

import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  SkipForward,
} from "lucide-react";

import { OptimisticPendingIndicator } from "@/components/shared/optimistic-pending-indicator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  completeFollowUpAction,
  skipFollowUpAction,
} from "@/features/follow-ups/actions-lifecycle";
import { getFollowUpRelatedHref } from "@/features/follow-ups/components/follow-up-item";
import {
  FollowUpDueBadge,
  FollowUpSendModeBadge,
} from "@/features/follow-ups/components/follow-up-status-badge";
import { FollowUpMessageCopyButton } from "@/features/follow-ups/components/follow-up-message-copy-button";
import { QuoteStatusBadge } from "@/features/quotes/components/quote-status-badge";
import {
  formatFollowUpDate,
  formatQuoteAmount,
  getFollowUpChannelLabel,
  followUpRecurrenceLabels,
} from "@/features/follow-ups/utils";
import type { FollowUpView } from "@/features/follow-ups/types";
import {
  type OptimisticActionResult,
} from "@/hooks/use-optimistic-mutation";
import { ChannelIcon, isQuoteStatus } from "./follow-up-board-shared";
function getTerminalStaleLabel(status: string | null | undefined): string | null {
  switch (status) {
    case "accepted":
      return "Quote accepted · No action needed";
    case "rejected":
      return "Quote rejected · No action needed";
    case "expired":
      return "Quote expired · No action needed";
    case "voided":
      return "Quote voided · No action needed";
    default:
      return null;
  }
}

/* -------------------------------------------------------------------------- */

export function FollowUpDetailDialog({
  followUp,
  businessSlug,
  onClose,
  onOptimisticRemove,
  isPendingKey,
}: {
  followUp: FollowUpView | null;
  businessSlug: string;
  onClose: () => void;
  onOptimisticRemove: (
    id: string,
    mutation?: () => Promise<OptimisticActionResult>,
  ) => void;
  isPendingKey: (key: string) => boolean;
}) {

  if (!followUp) {
    return null;
  }

  const relatedHref = getFollowUpRelatedHref(businessSlug, followUp);
  const channelLabel = getFollowUpChannelLabel(followUp.channel);
  const dueLabel = formatFollowUpDate(followUp.dueAt, followUp.businessTimezone);
  const hasRecurrence = followUp.recurrence !== "none";
  const isActioning = isPendingKey(followUp.id);
  const isAutomatic = (followUp.sendMode ?? "manual") === "automatic";
  const quoteAmount = followUp.quoteContext
    ? formatQuoteAmount(
        followUp.quoteContext.totalInCents,
        followUp.quoteContext.currency,
      )
    : null;
  const staleLabel = getTerminalStaleLabel(followUp.quoteContext?.status);

  function handleComplete() {
    onOptimisticRemove(followUp!.id, async () => {
      const formData = new FormData();
      const result = await completeFollowUpAction.bind(null, followUp!.id)({}, formData);
      if (result.success) {
        onClose();
      }
      return result;
    });
  }

  function handleSkip() {
    onOptimisticRemove(followUp!.id, async () => {
      const formData = new FormData();
      const result = await skipFollowUpAction.bind(null, followUp!.id)({}, formData);
      if (result.success) {
        onClose();
      }
      return result;
    });
  }

  return (
    <Dialog open={Boolean(followUp)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{followUp.title}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          {/* Customer row */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-sm font-medium text-foreground">
              {followUp.customerName}
            </span>
            <span className="flex items-center gap-1.5">
              <FollowUpSendModeBadge sendMode={followUp.sendMode ?? "manual"} />
              <FollowUpDueBadge bucket={followUp.dueBucket} />
            </span>
            <span className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground sm:w-auto sm:ml-auto">
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3" aria-hidden="true" />
                {dueLabel}
              </span>
              <span className="inline-flex items-center gap-1">
                <ChannelIcon channel={followUp.channel} className="size-3" />
                {channelLabel}
              </span>
              {hasRecurrence ? (
                <span>
                  Repeats: {followUpRecurrenceLabels[followUp.recurrence]}
                  {followUp.recurrenceLimit ? ` (${followUp.recurrenceCount}/${followUp.recurrenceLimit})` : ""}
                </span>
              ) : null}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {isAutomatic
              ? "Automated — emailed to the customer automatically at the due time."
              : "Manual — you'll send it yourself when it's due."}
          </p>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-[minmax(0,1fr)_13.5rem]">
            {/* Main column */}
            <div className="flex min-w-0 flex-col gap-4">
              {followUp.whyNow ? (
                <div className="flex flex-col gap-1.5">
                  <span className="meta-label">Why now</span>
                  <p className="text-sm leading-relaxed text-foreground">
                    {followUp.whyNow}
                  </p>
                </div>
              ) : null}

              {followUp.reason && (
                <div className="flex flex-col gap-1.5">
                  <span className="meta-label">What to do</span>
                  <p className="text-sm leading-relaxed text-foreground">
                    {followUp.reason}
                  </p>
                </div>
              )}

              {followUp.suggestedMessage && (
                <div data-padding="none" className="soft-panel flex flex-col gap-2 px-4 py-3 shadow-none">
                  <span className="meta-label">Suggested message</span>
                  <p className="text-sm leading-relaxed break-words text-foreground [overflow-wrap:anywhere]">
                    {followUp.suggestedMessage}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <FollowUpMessageCopyButton message={followUp.suggestedMessage} />
                  </div>
                </div>
              )}
            </div>

            {/* Side column */}
            <div className="flex min-w-0 flex-col gap-4">
              {followUp.quoteContext ? (
                <div className="flex flex-col gap-2">
                  <span className="meta-label">Quote context</span>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    {quoteAmount ? (
                      <span className="font-medium text-foreground tabular-nums">
                        {quoteAmount}
                      </span>
                    ) : null}
                    {isQuoteStatus(followUp.quoteContext.status) &&
                    followUp.quoteContext.status !== "sent" ? (
                      <QuoteStatusBadge status={followUp.quoteContext.status} />
                    ) : null}
                    {followUp.quoteContext.viewedAt ? (
                      <Badge variant="secondary" className="rounded-full">
                        Viewed
                      </Badge>
                    ) : null}
                    {followUp.quoteContext.sentAt ? (
                      <span>Sent {formatFollowUpDate(followUp.quoteContext.sentAt, followUp.businessTimezone)}</span>
                    ) : null}
                  </div>
                  {staleLabel ? (
                    <p className="text-xs text-muted-foreground">{staleLabel}</p>
                  ) : null}
                </div>
              ) : null}

              <div className="flex flex-col gap-2">
                <span className="meta-label">Linked {followUp.related.kind}</span>
                <Button asChild variant="outline" size="sm" className="justify-start">
                  <Link href={relatedHref} onClick={onClose} prefetch={true}>
                    <ArrowRight data-icon="inline-start" />
                    {followUp.related.label}
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button
            onClick={handleSkip}
            disabled={isActioning}
            variant="outline"
            size="sm"
          >
            <OptimisticPendingIndicator pending={isActioning} />
            <SkipForward data-icon="inline-start" />
            Dismiss
          </Button>
          <Button
            onClick={handleComplete}
            disabled={isActioning}
            size="sm"
          >
            <OptimisticPendingIndicator pending={isActioning} />
            <CheckCircle2 data-icon="inline-start" />
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

