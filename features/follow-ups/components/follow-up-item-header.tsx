"use client";

import { ChevronDown } from "lucide-react";

import {
  FollowUpDueBadge,
  FollowUpSendModeBadge,
  FollowUpStatusBadge,
} from "@/features/follow-ups/components/follow-up-status-badge";
import type { FollowUpView } from "@/features/follow-ups/types";
import { cn } from "@/lib/utils";

/** Collapsed row header: customer identity, badges, expand chevron. */
export function FollowUpHeaderRow({
  followUp,
  expanded,
  quoteAmount,
  dueLabel,
  channelLabel,
  staleLabel,
  isPending,
  onToggle,
}: {
  followUp: FollowUpView;
  expanded: boolean;
  quoteAmount: string | null;
  dueLabel: string;
  channelLabel: string;
  staleLabel: string | null;
  isPending: boolean;
  onToggle: () => void;
}) {
  return (
        <button
          aria-expanded={expanded}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-3 rounded-md text-left",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          )}
          onClick={onToggle}
          type="button"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="truncate text-sm font-medium text-foreground">
                {followUp.customerName}
              </span>
              {quoteAmount ? (
                <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground/80">
                  {quoteAmount}
                </span>
              ) : null}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {followUp.title}
            </span>
            {followUp.whyNow ? (
              <span className="truncate text-xs text-muted-foreground/80">
                {followUp.whyNow}
              </span>
            ) : null}
            <span className="truncate text-xs text-muted-foreground/70">
              {followUp.related.label} · Due {dueLabel} · via {channelLabel}
            </span>
            {staleLabel ? (
              <span className="truncate text-xs text-muted-foreground/70">
                {staleLabel}
              </span>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isPending ? (
              <FollowUpDueBadge bucket={followUp.dueBucket} />
            ) : (
              <FollowUpStatusBadge status={followUp.status} />
            )}
            <FollowUpSendModeBadge sendMode={followUp.sendMode ?? "manual"} />
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "motion-icon-swap size-4 text-muted-foreground",
                expanded && "rotate-180",
              )}
            />
          </div>
        </button>
  );
}
