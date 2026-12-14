"use client";

/** Follow-up board cards: standard follow-up card and auto-sequence card. */

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  SkipForward,
} from "lucide-react";

import { OptimisticPendingIndicator } from "@/components/shared/optimistic-pending-indicator";
import { Button } from "@/components/ui/button";
import {
  completeFollowUpAction,
  skipFollowUpAction,
} from "@/features/follow-ups/actions-lifecycle";
import {
  FollowUpSendModeBadge,
} from "@/features/follow-ups/components/follow-up-status-badge";
import {
  formatFollowUpDate,
  getFollowUpChannelLabel,
} from "@/features/follow-ups/utils";
import type { FollowUpView } from "@/features/follow-ups/types";
import {
  type OptimisticActionResult,
} from "@/hooks/use-optimistic-mutation";
import {
  type AutoSequenceItem,
} from "./follow-up-board-shared";
export function FollowUpCard({
  followUp,
  onSelect,
  motionState,
  itemRef,
  onOptimisticRemove,
  isPendingKey,
}: {
  followUp: FollowUpView;
  onSelect: (followUp: FollowUpView) => void;
  motionState?: "exiting";
  itemRef?: (node: HTMLElement | null) => void;
  onOptimisticRemove: (
    id: string,
    mutation?: () => Promise<OptimisticActionResult>,
  ) => void;
  isPendingKey: (key: string) => boolean;
}) {
  const channelLabel = getFollowUpChannelLabel(followUp.channel);
  const dueLabel = formatFollowUpDate(followUp.dueAt, followUp.businessTimezone);
  const isPending = isPendingKey(followUp.id);

  function handleComplete(e: React.MouseEvent) {
    e.stopPropagation();
    onOptimisticRemove(followUp.id, async () => {
      const formData = new FormData();
      return completeFollowUpAction.bind(null, followUp.id)({}, formData);
    });
  }

  function handleSkip(e: React.MouseEvent) {
    e.stopPropagation();
    onOptimisticRemove(followUp.id, async () => {
      const formData = new FormData();
      return skipFollowUpAction.bind(null, followUp.id)({}, formData);
    });
  }

  return (
    <div
      ref={itemRef}
      role="button"
      tabIndex={0}
      onClick={() => onSelect(followUp)}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(followUp); } }}
      className="motion-list-item surface-card relative flex w-full cursor-pointer flex-col gap-2 rounded-xl p-3.5 text-left transition-colors hover:border-[var(--control-border-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      data-motion-state={motionState}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-sm font-medium leading-tight">
          {followUp.customerName}
        </span>
        <FollowUpSendModeBadge sendMode={followUp.sendMode ?? "manual"} />
      </div>
      <p className="line-clamp-2 text-sm leading-snug text-foreground">
        {followUp.title}
      </p>
      <p className="truncate text-xs text-muted-foreground/80">
        Due {dueLabel} · via {channelLabel}
      </p>
      <div className="flex items-center gap-2 pt-0.5">
        <Button
          variant="default"
          size="xs"
          disabled={isPending}
          onClick={handleComplete}
        >
          <OptimisticPendingIndicator pending={isPending} />
          <CheckCircle2 data-icon="inline-start" className="size-3" />
          Done
        </Button>
        <Button
          variant="outline"
          size="xs"
          disabled={isPending}
          onClick={handleSkip}
        >
          <SkipForward data-icon="inline-start" className="size-3" />
          Dismiss
        </Button>
      </div>
    </div>
  );
}

export function AutoSequenceCard({
  item,
  businessSlug,
}: {
  item: AutoSequenceItem;
  businessSlug: string;
}) {
  return (
    <div className="flex w-full flex-col gap-2 rounded-xl border border-dashed border-border/80 bg-card p-3.5 text-left">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-sm font-medium leading-tight">
          {item.customerName}
        </span>
        <FollowUpSendModeBadge sendMode="automatic" />
      </div>
      <p className="truncate text-xs text-muted-foreground/80">
        {item.quoteNumber ? `Quote ${item.quoteNumber}` : item.quoteTitle}
        {item.sequence.nextSendAt
          ? ` · Next email ${formatFollowUpDate(item.sequence.nextSendAt, item.businessTimezone)}`
          : null}
      </p>
      <div className="flex items-center gap-2 pt-0.5">
        <span className="text-xs text-muted-foreground">
          Email {item.sequence.attempts} of {item.sequence.maxAttempts}
        </span>
        <Button asChild variant="outline" size="xs" className="ml-auto">
          <Link href={`/${businessSlug}/quotes/${item.quoteId}`} prefetch={true}>
            View quote
            <ArrowRight data-icon="inline-end" className="size-3" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Follow-up Detail Dialog                                                    */
