/**
 * Recurrence spawning: creates the next occurrence of a repeating
 * follow-up when the series should continue.
 */
import "server-only";

import type {
  FollowUpCategory,
  FollowUpChannel,
  FollowUpRecurrence,
  FollowUpSendMode,
  FollowUpTerminationCondition,
} from "@/features/follow-ups/types";
import {
  createActivityId,
  createFollowUpId,
  formatFollowUpDate,
  getNextRecurrenceDueDate,
  shouldRecur,
} from "@/features/follow-ups/utils";
import {
  activityLogs,
  followUps,
} from "@/lib/db/schema";

import {
  shouldTerminateRecurrence,
  type FollowUpTransaction,
} from "./mutations-shared";
/** The fields a follow-up passes on to its next recurring occurrence. */
export type RecurrenceParent = {
  inquiryId: string | null;
  quoteId: string | null;
  title: string;
  reason: string;
  category: FollowUpCategory;
  channel: FollowUpChannel;
  assignedToUserId: string | null;
  dueAt: Date;
  sendMode: FollowUpSendMode;
  recurrence: FollowUpRecurrence;
  recurrenceCount: number;
  recurrenceLimit: number | null;
  terminationCondition: FollowUpTerminationCondition | null;
};

/**
 * Create the next occurrence of a repeating follow-up.
 *
 * Shared by the single-record completion, the bulk completion and the
 * automatic send, so a recurring series keeps running however the current
 * occurrence is cleared. Returns the new follow-up id, or `null` when the
 * series must stop.
 */
export async function spawnNextRecurrence(
  tx: FollowUpTransaction,
  {
    businessId,
    actorUserId,
    parent,
    parentFollowUpId,
    now,
    timezone,
  }: {
    businessId: string;
    /** `null` for system-driven transitions (the automatic send job). */
    actorUserId: string | null;
    parent: RecurrenceParent;
    parentFollowUpId: string;
    now: Date;
    /** Business timezone — the recorded dates are read in it. */
    timezone?: string;
  },
) {
  if (
    !shouldRecur({
      recurrence: parent.recurrence as FollowUpRecurrence,
      recurrenceCount: parent.recurrenceCount,
      recurrenceLimit: parent.recurrenceLimit,
    })
  ) {
    return null;
  }

  const shouldTerminate = await shouldTerminateRecurrence(
    tx,
    {
      recurrence: parent.recurrence,
      recurrenceLimit: parent.recurrenceLimit,
      recurrenceCount: parent.recurrenceCount,
      terminationCondition: parent.terminationCondition,
      inquiryId: parent.inquiryId,
      quoteId: parent.quoteId,
    },
    businessId,
  );

  if (shouldTerminate) {
    return null;
  }

  const nextDueAt = getNextRecurrenceDueDate(
    parent.dueAt,
    parent.recurrence as Exclude<FollowUpRecurrence, "none">,
    timezone,
  );
  const nextFollowUpId = createFollowUpId();

  await tx.insert(followUps).values({
    id: nextFollowUpId,
    businessId,
    inquiryId: parent.inquiryId,
    quoteId: parent.quoteId,
    assignedToUserId: parent.assignedToUserId,
    title: parent.title,
    reason: parent.reason,
    category: parent.category,
    channel: parent.channel as typeof followUps.$inferInsert.channel,
    sendMode: parent.sendMode,
    recurrence: parent.recurrence,
    recurrenceCount: parent.recurrenceCount + 1,
    recurrenceLimit: parent.recurrenceLimit,
    terminationCondition: parent.terminationCondition,
    parentFollowUpId,
    dueAt: nextDueAt,
    status: "pending",
    createdByUserId: actorUserId,
    createdAt: now,
    updatedAt: now,
  });

  await tx.insert(activityLogs).values({
    id: createActivityId(),
    businessId,
    inquiryId: parent.inquiryId,
    quoteId: parent.quoteId,
    actorUserId,
    type: "follow_up.created",
    summary: `Recurring follow-up created for ${formatFollowUpDate(nextDueAt, timezone)}.`,
    metadata: {
      followUpId: nextFollowUpId,
      title: parent.title,
      reason: parent.reason,
      channel: parent.channel,
      sendMode: parent.sendMode,
      dueAt: nextDueAt.toISOString(),
      parentFollowUpId,
    },
    createdAt: now,
    updatedAt: now,
  });

  return nextFollowUpId;
}
