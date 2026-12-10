"use client";

import Link from "next/link";
import { ArrowRight, Calendar } from "lucide-react";

import { FollowUpActions } from "@/features/follow-ups/components/follow-up-actions";
import { FollowUpAiMessageButton } from "@/features/follow-ups/components/follow-up-ai-message-button";
import { FollowUpMessageCopyButton } from "@/features/follow-ups/components/follow-up-message-copy-button";
import type { FollowUpView } from "@/features/follow-ups/types";
import {
  formatFollowUpDate,
  followUpRecurrenceLabels,
  followUpTerminationConditionLabels,
} from "@/features/follow-ups/utils";

import { ChannelIcon, type FollowUpItemProps } from "./follow-up-item-shared";

/** Expanded follow-up body: meta row, reason, suggested message, workflow actions. */
export function FollowUpExpandedBody({
  followUp,
  dueLabel,
  channelLabel,
  staleLabel,
  relatedHref,
  showMessage,
  businessName,
  aiTone,
  isPending,
  completeAction,
  skipAction,
  rescheduleAction,
  snoozeAction,
  onOptimisticRemove,
}: {
  followUp: FollowUpView;
  dueLabel: string;
  channelLabel: string;
  staleLabel: string | null;
  relatedHref: string;
  showMessage: boolean;
  businessName?: string;
  aiTone: "balanced" | "warm" | "direct" | "formal";
  isPending: boolean;
  completeAction: NonNullable<FollowUpItemProps["completeAction"]>;
  skipAction: NonNullable<FollowUpItemProps["skipAction"]>;
  rescheduleAction: NonNullable<FollowUpItemProps["rescheduleAction"]>;
  snoozeAction: NonNullable<FollowUpItemProps["snoozeAction"]>;
  onOptimisticRemove: FollowUpItemProps["onOptimisticRemove"];
}) {
  return (
        <div className="flex flex-col gap-4 border-t border-border/40 px-4 pb-4 pt-3.5 sm:px-5 sm:pb-5">
          {/* Meta row + reason */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3" aria-hidden="true" />
                {dueLabel}
              </span>
              <span
                aria-hidden="true"
                className="size-1 rounded-full bg-muted-foreground/40"
              />
              <span className="inline-flex items-center gap-1">
                <ChannelIcon channel={followUp.channel} />
                {channelLabel}
              </span>
              <span
                aria-hidden="true"
                className="size-1 rounded-full bg-muted-foreground/40"
              />
              <Link
                className="inline-flex items-center gap-1 font-medium text-primary-ink hover:underline"
                href={relatedHref}
                prefetch={true}
              >
                {followUp.related.label}
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            </div>
            {followUp.whyNow ? (
              <p className="text-sm leading-6 text-foreground">
                {followUp.whyNow}
              </p>
            ) : null}
            <p className="text-sm leading-6 text-muted-foreground">
              {followUp.reason}
            </p>
            {staleLabel ? (
              <p className="text-xs text-muted-foreground">{staleLabel}</p>
            ) : null}

            {/* Recurrence schedule and termination rule */}
            {followUp.recurrence !== "none" && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span>
                  Repeats {followUpRecurrenceLabels[followUp.recurrence].toLowerCase()}
                </span>
                {followUp.terminationCondition === "count" && followUp.recurrenceLimit && (
                  <>
                    <span
                      aria-hidden="true"
                      className="size-1 rounded-full bg-muted-foreground/40"
                    />
                    <span>
                      {followUp.recurrenceCount} of {followUp.recurrenceLimit} occurrences
                    </span>
                  </>
                )}
                {followUp.terminationCondition === "terminal_status" && (
                  <>
                    <span
                      aria-hidden="true"
                      className="size-1 rounded-full bg-muted-foreground/40"
                    />
                    <span>
                      {followUpTerminationConditionLabels.terminal_status}
                    </span>
                  </>
                )}
                {!followUp.terminationCondition && followUp.recurrenceLimit && (
                  <>
                    <span
                      aria-hidden="true"
                      className="size-1 rounded-full bg-muted-foreground/40"
                    />
                    <span>
                      {followUp.recurrenceCount} of {followUp.recurrenceLimit} repeats
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Suggested message */}
          {showMessage && followUp.suggestedMessage ? (
            <div data-padding="none" className="soft-panel flex flex-col gap-2.5 px-4 py-3.5 shadow-none">
              <p className="meta-label">Suggested message</p>
              <p className="text-sm leading-6 text-foreground">
                {followUp.suggestedMessage}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <FollowUpMessageCopyButton message={followUp.suggestedMessage} />
                {isPending && businessName ? (
                  <FollowUpAiMessageButton
                    aiTone={aiTone}
                    followUpId={followUp.id}
                  />
                ) : null}
              </div>
            </div>
          ) : showMessage && isPending && businessName ? (
            <FollowUpAiMessageButton
              aiTone={aiTone}
              followUpId={followUp.id}
            />
          ) : null}

          {/* Workflow actions */}
          {isPending ? (
            <div className="pt-1">
              <FollowUpActions
                completeAction={completeAction}
                dueAt={followUp.dueAt}
                onOptimisticDismiss={onOptimisticRemove}
                rescheduleAction={rescheduleAction}
                skipAction={skipAction}
                snoozeAction={snoozeAction}
                timezone={followUp.businessTimezone}
              />
            </div>
          ) : null}

          {/* Completion note */}
          {followUp.completionNote ? (
            <div data-padding="none" className="soft-panel px-4 py-3 shadow-none">
              <p className="meta-label mb-1">Outcome</p>
              <p className="text-sm text-foreground">{followUp.completionNote}</p>
            </div>
          ) : null}

          {/* Snoozed indicator */}
          {followUp.snoozedUntil && isPending ? (
            <p className="text-xs text-muted-foreground">
              Snoozed until {formatFollowUpDate(followUp.snoozedUntil, followUp.businessTimezone)}
            </p>
          ) : null}
        </div>
  );
}
