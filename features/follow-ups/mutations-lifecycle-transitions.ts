/**
 * Single-record follow-up transitions: complete, skip, and reschedule.
 */
import "server-only";

import { and, eq, isNull } from "drizzle-orm";

import type {
  FollowUpRescheduleInput,
} from "@/features/follow-ups/schemas";
import {
  createActivityId,
  formatFollowUpDate,
  getFollowUpCategory,
  parseFollowUpDueDateInput,
} from "@/features/follow-ups/utils";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  followUps,
} from "@/lib/db/schema";

import { spawnNextRecurrence } from "./mutations-recurrence";
import type { UpdateFollowUpRecordInput } from "./mutations-shared";
export async function completeFollowUpForBusiness({
  businessId,
  followUpId,
  actorUserId,
  completionNote,
  timezone,
}: UpdateFollowUpRecordInput & {
  completionNote?: string | null;
  /** Business timezone — the recorded dates are read in it. */
  timezone?: string;
}) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingFollowUp] = await tx
      .select({
        id: followUps.id,
        inquiryId: followUps.inquiryId,
        quoteId: followUps.quoteId,
        title: followUps.title,
        reason: followUps.reason,
        category: followUps.category,
        channel: followUps.channel,
        assignedToUserId: followUps.assignedToUserId,
        status: followUps.status,
        dueAt: followUps.dueAt,
        sendMode: followUps.sendMode,
        recurrence: followUps.recurrence,
        recurrenceCount: followUps.recurrenceCount,
        recurrenceLimit: followUps.recurrenceLimit,
        terminationCondition: followUps.terminationCondition,
      })
      .from(followUps)
      .where(
        and(
          eq(followUps.id, followUpId),
          eq(followUps.businessId, businessId),
          isNull(followUps.deletedAt),
        ),
      )
      .limit(1)
      // Lock the row so a double submit (or a race with the auto-send job)
      // cannot both pass the `pending` check and spawn two occurrences.
      .for("update");

    if (!existingFollowUp) {
      return null;
    }

    if (existingFollowUp.status === "completed") {
      return {
        changed: false,
        locked: false,
        followUpId,
        inquiryId: existingFollowUp.inquiryId,
        quoteId: existingFollowUp.quoteId,
        status: existingFollowUp.status,
      } as const;
    }

    if (existingFollowUp.status !== "pending") {
      return {
        changed: false,
        locked: true,
        followUpId,
        inquiryId: existingFollowUp.inquiryId,
        quoteId: existingFollowUp.quoteId,
        status: existingFollowUp.status,
      } as const;
    }

    const [updated] = await tx
      .update(followUps)
      .set({
        status: "completed",
        completedAt: now,
        completionNote: completionNote ?? null,
        skippedAt: null,
        snoozedUntil: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(followUps.id, followUpId),
          eq(followUps.businessId, businessId),
          eq(followUps.status, "pending"),
        ),
      )
      .returning({ id: followUps.id });

    if (!updated) {
      // Another transaction won the race — do not log or spawn a second time.
      return {
        changed: false,
        locked: true,
        followUpId,
        inquiryId: existingFollowUp.inquiryId,
        quoteId: existingFollowUp.quoteId,
        status: existingFollowUp.status,
      } as const;
    }

    await tx.insert(activityLogs).values({
      id: createActivityId(),
      businessId,
      inquiryId: existingFollowUp.inquiryId,
      quoteId: existingFollowUp.quoteId,
      actorUserId,
      type: "follow_up.completed",
      summary: completionNote
        ? `Follow-up completed: ${completionNote.slice(0, 80)}`
        : "Follow-up completed.",
      metadata: {
        followUpId,
        title: existingFollowUp.title,
        ...(completionNote ? { completionNote } : {}),
      },
      createdAt: now,
      updatedAt: now,
    });

    await spawnNextRecurrence(tx, {
      businessId,
      actorUserId,
      parent: {
        ...existingFollowUp,
        category: getFollowUpCategory(existingFollowUp.category),
      },
      parentFollowUpId: followUpId,
      now,
      timezone,
    });

    return {
      changed: true,
      locked: false,
      followUpId,
      inquiryId: existingFollowUp.inquiryId,
      quoteId: existingFollowUp.quoteId,
      status: "completed" as const,
    };
  });
}

export async function skipFollowUpForBusiness({
  businessId,
  followUpId,
  actorUserId,
}: UpdateFollowUpRecordInput) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingFollowUp] = await tx
      .select({
        id: followUps.id,
        inquiryId: followUps.inquiryId,
        quoteId: followUps.quoteId,
        title: followUps.title,
        status: followUps.status,
      })
      .from(followUps)
      .where(
        and(
          eq(followUps.id, followUpId),
          eq(followUps.businessId, businessId),
          isNull(followUps.deletedAt),
        ),
      )
      .limit(1)
      .for("update");

    if (!existingFollowUp) {
      return null;
    }

    if (existingFollowUp.status === "skipped") {
      return {
        changed: false,
        locked: false,
        followUpId,
        inquiryId: existingFollowUp.inquiryId,
        quoteId: existingFollowUp.quoteId,
        status: existingFollowUp.status,
      } as const;
    }

    if (existingFollowUp.status !== "pending") {
      return {
        changed: false,
        locked: true,
        followUpId,
        inquiryId: existingFollowUp.inquiryId,
        quoteId: existingFollowUp.quoteId,
        status: existingFollowUp.status,
      } as const;
    }

    const [updated] = await tx
      .update(followUps)
      .set({
        status: "skipped",
        completedAt: null,
        skippedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(followUps.id, followUpId),
          eq(followUps.businessId, businessId),
          eq(followUps.status, "pending"),
        ),
      )
      .returning({ id: followUps.id });

    if (!updated) {
      return {
        changed: false,
        locked: true,
        followUpId,
        inquiryId: existingFollowUp.inquiryId,
        quoteId: existingFollowUp.quoteId,
        status: existingFollowUp.status,
      } as const;
    }

    await tx.insert(activityLogs).values({
      id: createActivityId(),
      businessId,
      inquiryId: existingFollowUp.inquiryId,
      quoteId: existingFollowUp.quoteId,
      actorUserId,
      type: "follow_up.skipped",
      summary: "Follow-up skipped.",
      metadata: {
        followUpId,
        title: existingFollowUp.title,
      },
      createdAt: now,
      updatedAt: now,
    });

    return {
      changed: true,
      locked: false,
      followUpId,
      inquiryId: existingFollowUp.inquiryId,
      quoteId: existingFollowUp.quoteId,
      status: "skipped" as const,
    };
  });
}

export async function rescheduleFollowUpForBusiness({
  businessId,
  followUpId,
  actorUserId,
  followUp,
  timezone,
}: UpdateFollowUpRecordInput & {
  followUp: FollowUpRescheduleInput;
  timezone?: string;
}) {
  const now = new Date();
  const dueAt = parseFollowUpDueDateInput(followUp.dueDate, timezone);

  return db.transaction(async (tx) => {
    const [existingFollowUp] = await tx
      .select({
        id: followUps.id,
        inquiryId: followUps.inquiryId,
        quoteId: followUps.quoteId,
        title: followUps.title,
        status: followUps.status,
        dueAt: followUps.dueAt,
      })
      .from(followUps)
      .where(
        and(
          eq(followUps.id, followUpId),
          eq(followUps.businessId, businessId),
          isNull(followUps.deletedAt),
        ),
      )
      .limit(1)
      .for("update");

    if (!existingFollowUp) {
      return null;
    }

    if (existingFollowUp.status !== "pending") {
      return {
        changed: false,
        locked: true,
        followUpId,
        inquiryId: existingFollowUp.inquiryId,
        quoteId: existingFollowUp.quoteId,
        status: existingFollowUp.status,
      } as const;
    }

    const [updated] = await tx
      .update(followUps)
      .set({
        dueAt,
        reminderSentAt: null,
        overdueNotifiedAt: null,
        snoozedUntil: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(followUps.id, followUpId),
          eq(followUps.businessId, businessId),
          eq(followUps.status, "pending"),
        ),
      )
      .returning({ id: followUps.id });

    if (!updated) {
      return {
        changed: false,
        locked: true,
        followUpId,
        inquiryId: existingFollowUp.inquiryId,
        quoteId: existingFollowUp.quoteId,
        status: existingFollowUp.status,
      } as const;
    }

    await tx.insert(activityLogs).values({
      id: createActivityId(),
      businessId,
      inquiryId: existingFollowUp.inquiryId,
      quoteId: existingFollowUp.quoteId,
      actorUserId,
      type: "follow_up.rescheduled",
      summary: `Follow-up rescheduled to ${formatFollowUpDate(dueAt, timezone)}.`,
      metadata: {
        followUpId,
        title: existingFollowUp.title,
        previousDueAt: existingFollowUp.dueAt.toISOString(),
        dueAt: dueAt.toISOString(),
      },
      createdAt: now,
      updatedAt: now,
    });

    return {
      changed: true,
      locked: false,
      followUpId,
      inquiryId: existingFollowUp.inquiryId,
      quoteId: existingFollowUp.quoteId,
      status: "pending" as const,
    };
  });
}
