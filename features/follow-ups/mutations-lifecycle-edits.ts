/**
 * Single-record follow-up edits: edit fields, delete, reassign, snooze.
 */
import "server-only";

import { and, eq, isNull } from "drizzle-orm";

import type {
  FollowUpEditInput,
  FollowUpReassignInput,
} from "@/features/follow-ups/schemas";
import {
  createActivityId,
  formatFollowUpDate,
  parseFollowUpDueDateInput,
} from "@/features/follow-ups/utils";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  followUps,
} from "@/lib/db/schema";

import {
  assertAssigneeIsBusinessMember,
  assertAutomaticSendAllowed,
  type UpdateFollowUpRecordInput,
} from "./mutations-shared";
export async function editFollowUpForBusiness({
  businessId,
  followUpId,
  actorUserId,
  followUp,
  timezone,
}: UpdateFollowUpRecordInput & {
  followUp: FollowUpEditInput;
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
        status: followUps.status,
        title: followUps.title,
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

    await assertAutomaticSendAllowed(tx, businessId, followUp.sendMode);

    const [updated] = await tx
      .update(followUps)
      .set({
        title: followUp.title,
        reason: followUp.reason,
        channel: followUp.channel,
        category: followUp.category ?? "sales",
        sendMode: followUp.sendMode ?? "manual",
        dueAt,
        recurrence: followUp.recurrence ?? "none",
        recurrenceLimit: followUp.recurrenceLimit ?? null,
        terminationCondition: followUp.terminationCondition ?? null,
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
      type: "follow_up.edited",
      summary: `Follow-up edited: "${followUp.title}".`,
      metadata: {
        followUpId,
        title: followUp.title,
        reason: followUp.reason,
        channel: followUp.channel,
        category: followUp.category,
        sendMode: followUp.sendMode,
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

export async function deleteFollowUpForBusiness({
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
        deletedAt: followUps.deletedAt,
      })
      .from(followUps)
      .where(
        and(eq(followUps.id, followUpId), eq(followUps.businessId, businessId)),
      )
      .limit(1)
      .for("update");

    if (!existingFollowUp) {
      return null;
    }

    if (existingFollowUp.deletedAt) {
      return {
        changed: false,
        followUpId,
        inquiryId: existingFollowUp.inquiryId,
        quoteId: existingFollowUp.quoteId,
      } as const;
    }

    await tx
      .update(followUps)
      .set({
        deletedAt: now,
        deletedByUserId: actorUserId,
        updatedAt: now,
      })
      .where(
        and(eq(followUps.id, followUpId), eq(followUps.businessId, businessId)),
      );

    await tx.insert(activityLogs).values({
      id: createActivityId(),
      businessId,
      inquiryId: existingFollowUp.inquiryId,
      quoteId: existingFollowUp.quoteId,
      actorUserId,
      type: "follow_up.deleted",
      summary: `Follow-up deleted: "${existingFollowUp.title}".`,
      metadata: {
        followUpId,
        title: existingFollowUp.title,
      },
      createdAt: now,
      updatedAt: now,
    });

    return {
      changed: true,
      followUpId,
      inquiryId: existingFollowUp.inquiryId,
      quoteId: existingFollowUp.quoteId,
    };
  });
}

export async function reassignFollowUpForBusiness({
  businessId,
  followUpId,
  actorUserId,
  reassign,
}: UpdateFollowUpRecordInput & {
  reassign: FollowUpReassignInput;
}) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingFollowUp] = await tx
      .select({
        id: followUps.id,
        inquiryId: followUps.inquiryId,
        quoteId: followUps.quoteId,
        title: followUps.title,
        status: followUps.status,
        assignedToUserId: followUps.assignedToUserId,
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

    if (existingFollowUp.assignedToUserId === reassign.assignedToUserId) {
      return {
        changed: false,
        locked: false,
        followUpId,
        inquiryId: existingFollowUp.inquiryId,
        quoteId: existingFollowUp.quoteId,
        status: existingFollowUp.status,
      } as const;
    }

    // The assignee must belong to this business — a follow-up can never point
    // at a user of another tenant.
    await assertAssigneeIsBusinessMember(
      tx,
      businessId,
      reassign.assignedToUserId,
    );

    const [updated] = await tx
      .update(followUps)
      .set({
        assignedToUserId: reassign.assignedToUserId,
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
      type: "follow_up.reassigned",
      summary: `Follow-up reassigned.`,
      metadata: {
        followUpId,
        title: existingFollowUp.title,
        previousAssignedToUserId: existingFollowUp.assignedToUserId,
        assignedToUserId: reassign.assignedToUserId,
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
      status: existingFollowUp.status,
    };
  });
}

// ---------------------------------------------------------------------------
// Snooze
// ---------------------------------------------------------------------------

export async function snoozeFollowUpForBusiness({
  businessId,
  followUpId,
  actorUserId,
  snoozedUntil,
  timezone,
}: UpdateFollowUpRecordInput & {
  snoozedUntil: Date;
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
        snoozedUntil,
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
      type: "follow_up.snoozed",
      summary: `Follow-up snoozed until ${formatFollowUpDate(snoozedUntil, timezone)}.`,
      metadata: {
        followUpId,
        title: existingFollowUp.title,
        snoozedUntil: snoozedUntil.toISOString(),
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
      status: existingFollowUp.status,
    };
  });
}
