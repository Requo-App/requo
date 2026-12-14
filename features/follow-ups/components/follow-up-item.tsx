"use client";

import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";

import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import {
  completeFollowUpAction,
  deleteFollowUpAction,
  skipFollowUpAction,
  snoozeFollowUpAction,
} from "@/features/follow-ups/actions-lifecycle";
import {
  editFollowUpAction,
  reassignFollowUpAction,
  rescheduleFollowUpAction,
} from "@/features/follow-ups/actions-edit";
import { FollowUpEditDialog } from "@/features/follow-ups/components/follow-up-edit-dialog";
import { FollowUpReassignDialog } from "@/features/follow-ups/components/follow-up-reassign-dialog";
import type {
  FollowUpDeleteActionState,
} from "@/features/follow-ups/types";
import {
  formatFollowUpDate,
  formatQuoteAmount,
  getFollowUpChannelLabel,
} from "@/features/follow-ups/utils";
import { useDeferredActionState } from "@/hooks/use-deferred-action-state";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import { cn } from "@/lib/utils";

import { FollowUpExpandedBody } from "./follow-up-item-expanded";
import { FollowUpHeaderRow } from "./follow-up-item-header";
import { FollowUpOverflowMenu } from "./follow-up-item-overflow";
import {
  getFollowUpRelatedHref,
  type FollowUpItemProps,
} from "./follow-up-item-shared";

export { getFollowUpRelatedHref } from "./follow-up-item-shared";

export function FollowUpItem({
  businessSlug,
  businessName,
  className,
  compact: _compact = false,
  followUp,
  members = [],
  showMessage = true,
  aiTone = "balanced",
  motionState,
  itemRef,
  onOptimisticRemove,
  completeAction: completeActionProp,
  skipAction: skipActionProp,
  rescheduleAction: rescheduleActionProp,
  snoozeAction: snoozeActionProp,
  editAction: editActionProp,
  deleteAction: deleteActionProp,
  reassignAction: reassignActionProp,
}: FollowUpItemProps) {
  const [expanded, setExpanded] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const editTriggerRef = useRef<HTMLDivElement>(null);
  const reassignTriggerRef = useRef<HTMLDivElement>(null);
  const { refreshNow } = useDeferredRefresh();
  const deleteFormRef = useRef<HTMLFormElement>(null);
  const relatedHref = getFollowUpRelatedHref(businessSlug, followUp);

  const completeAction =
    completeActionProp ?? completeFollowUpAction.bind(null, followUp.id);
  const skipAction = skipActionProp ?? skipFollowUpAction.bind(null, followUp.id);
  const rescheduleAction =
    rescheduleActionProp ?? rescheduleFollowUpAction.bind(null, followUp.id);
  const snoozeAction =
    snoozeActionProp ?? snoozeFollowUpAction.bind(null, followUp.id);
  const editAction = editActionProp ?? editFollowUpAction.bind(null, followUp.id);
  const deleteAction =
    deleteActionProp ?? deleteFollowUpAction.bind(null, followUp.id);
  const reassignAction =
    reassignActionProp ?? reassignFollowUpAction.bind(null, followUp.id);

  const [, deleteFormAction, isDeletePending] = useDeferredActionState(
    deleteAction,
    {} as FollowUpDeleteActionState,
    {
      onOptimistic: onOptimisticRemove,
      onRevert: refreshNow,
      onSuccess: () => {
        setShowDeleteConfirm(false);
      },
    },
  );

  const channelLabel = getFollowUpChannelLabel(followUp.channel);
  const dueLabel = formatFollowUpDate(followUp.dueAt, followUp.businessTimezone);
  const isPending = followUp.status === "pending";
  const staleLabel = (() => {
    switch (followUp.quoteContext?.status) {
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
  })();
  const quoteAmount = followUp.quoteContext
    ? formatQuoteAmount(
        followUp.quoteContext.totalInCents,
        followUp.quoteContext.currency,
      )
    : null;

  return (
    <div
      ref={itemRef}
      className={cn(
        "motion-list-item rounded-xl border border-border/60 bg-card transition-colors",
        expanded ? "border-border/80" : "hover:border-border/80",
        className,
      )}
      data-expanded={expanded}
      data-motion-state={motionState}
    >
      {/* Header row: identity + single status + chevron + overflow */}
      <div className="flex items-center gap-2 px-3 py-2.5 sm:px-4">
        <FollowUpHeaderRow
          channelLabel={channelLabel}
          dueLabel={dueLabel}
          expanded={expanded}
          followUp={followUp}
          isPending={isPending}
          onToggle={() => setExpanded(!expanded)}
          quoteAmount={quoteAmount}
          staleLabel={staleLabel}
        />

        <FollowUpOverflowMenu
          editTriggerRef={editTriggerRef}
          hasMembers={members.length > 1}
          isPending={isPending}
          onDelete={() => setShowDeleteConfirm(true)}
          reassignTriggerRef={reassignTriggerRef}
        />
      </div>

      {expanded ? (
        <FollowUpExpandedBody
          aiTone={aiTone}
          businessName={businessName}
          channelLabel={channelLabel}
          completeAction={completeAction}
          dueLabel={dueLabel}
          followUp={followUp}
          isPending={isPending}
          onOptimisticRemove={onOptimisticRemove}
          relatedHref={relatedHref}
          rescheduleAction={rescheduleAction}
          showMessage={showMessage}
          skipAction={skipAction}
          snoozeAction={snoozeAction}
          staleLabel={staleLabel}
        />
      ) : null}

      {/* Edit dialog — trigger hidden, opened via ref */}
      {isPending ? (
        <div ref={editTriggerRef} className="sr-only">
          <FollowUpEditDialog action={editAction} followUp={followUp} />
        </div>
      ) : null}

      {/* Delete confirm */}
      <form ref={deleteFormRef} action={deleteFormAction} className="hidden" />
      <ConfirmationDialog
        open={showDeleteConfirm}
        onOpenChange={setShowDeleteConfirm}
        title="Delete this follow-up?"
        description={
          <>
            This removes &ldquo;{followUp.title}&rdquo; from your list. This
            cannot be undone.
          </>
        }
        confirmLabel="Delete"
        onConfirm={() => deleteFormRef.current?.requestSubmit()}
        isPending={isDeletePending}
        tone="destructive"
        icon={Trash2}
      />

      {/* Reassign — trigger hidden, opened from the row menu via ref */}
      {members.length > 1 && isPending ? (
        <div ref={reassignTriggerRef} className="sr-only">
          <FollowUpReassignDialog
            action={reassignAction}
            currentAssignedUserId={followUp.assignedToUserId}
            members={members}
          />
        </div>
      ) : null}
    </div>
  );
}
