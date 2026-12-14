/**
 * Inquiry records: note additions and status changes with activity,
 * notification, and follow-up termination side effects.
 */
import "server-only";

import { db } from "@/lib/db/client";
import { newEntityId } from "@/lib/ids";
import {
  activityLogs,
  businesses,
  inquiries,
  inquiryNotes,
} from "@/lib/db/schema";
import { terminateRecurringFollowUpsForRecords } from "@/features/follow-ups/mutations";
import type {
  InquiryWorkflowStatus,
} from "@/features/inquiries/types";
import { getEffectiveInquiryStatus } from "@/features/inquiries/status-sql";
import { getInquiryStatusLabel } from "@/features/inquiries/utils";
import { and, eq, isNull } from "drizzle-orm";

type AddInquiryNoteForBusinessInput = {
  businessId: string;
  inquiryId: string;
  authorUserId: string;
  body: string;
};

export async function addInquiryNoteForBusiness({
  businessId,
  inquiryId,
  authorUserId,
  body,
}: AddInquiryNoteForBusinessInput) {
  const noteId = newEntityId();
  const activityId = newEntityId();
  const now = new Date();

  return db.transaction(async (tx) => {
    const [inquiry] = await tx
      .select({ id: inquiries.id })
      .from(inquiries)
      .where(and(eq(inquiries.id, inquiryId), eq(inquiries.businessId, businessId)))
      .limit(1);

    if (!inquiry) {
      return null;
    }

    await tx.insert(inquiryNotes).values({
      id: noteId,
      businessId,
      inquiryId,
      authorUserId,
      body,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(activityLogs).values({
      id: activityId,
      businessId,
      inquiryId,
      actorUserId: authorUserId,
      type: "inquiry.note_added",
      summary: "Internal note added.",
      metadata: {
        noteId,
      },
      createdAt: now,
      updatedAt: now,
    });

    return {
      noteId,
    };
  });
}

type ChangeInquiryStatusForBusinessInput = {
  businessId: string;
  inquiryId: string;
  actorUserId: string;
  nextStatus: InquiryWorkflowStatus;
};

export async function changeInquiryStatusForBusiness({
  businessId,
  inquiryId,
  actorUserId,
  nextStatus,
}: ChangeInquiryStatusForBusinessInput) {
  const activityId = newEntityId();
  const now = new Date();

  const result = await db.transaction(async (tx) => {
    const [existingInquiry] = await tx
      .select({
        id: inquiries.id,
        status: inquiries.status,
        effectiveStatus: getEffectiveInquiryStatus,
        archivedAt: inquiries.archivedAt,
        businessId: businesses.id,
        customerName: inquiries.customerName,
      })
      .from(inquiries)
      .innerJoin(businesses, eq(inquiries.businessId, businesses.id))
      .where(
        and(
          eq(inquiries.id, inquiryId),
          eq(inquiries.businessId, businessId),
          // A soft-deleted inquiry is out of the list; mutating it would
          // only add a misleading activity row.
          isNull(inquiries.deletedAt),
        ),
      )
      .limit(1);

    if (!existingInquiry) {
      return null;
    }

    if (existingInquiry.archivedAt) {
      return {
        changed: false,
        locked: true,
        lockedReason: "archived" as const,
        previousStatus: existingInquiry.status,
        nextStatus: existingInquiry.status,
        effectiveStatus: existingInquiry.effectiveStatus,
      };
    }

    if (existingInquiry.status === nextStatus) {
      // Nothing to write. The visible status may still be derived (an open
      // inquiry with a past deadline reads as "overdue"), so the caller is
      // told the status the owner actually sees.
      return {
        changed: false,
        locked: false,
        previousStatus: existingInquiry.status,
        nextStatus,
        effectiveStatus: existingInquiry.effectiveStatus,
      };
    }

    await tx
      .update(inquiries)
      .set({
        status: nextStatus,
        updatedAt: now,
      })
      .where(and(eq(inquiries.id, inquiryId), eq(inquiries.businessId, businessId)));

    // Read the effective status back so the confirmation matches the badge
    // the owner is about to see.
    const [updatedInquiry] = await tx
      .select({ effectiveStatus: getEffectiveInquiryStatus })
      .from(inquiries)
      .where(and(eq(inquiries.id, inquiryId), eq(inquiries.businessId, businessId)))
      .limit(1);

    await tx.insert(activityLogs).values({
      id: activityId,
      businessId,
      inquiryId,
      actorUserId,
      type: "inquiry.status_changed",
      summary: `Inquiry moved from ${getInquiryStatusLabel(
        existingInquiry.status,
      )} to ${getInquiryStatusLabel(nextStatus)}.`,
      metadata: {
        previousStatus: existingInquiry.status,
        nextStatus,
      },
      createdAt: now,
      updatedAt: now,
    });

    return {
      changed: true,
      locked: false,
      previousStatus: existingInquiry.status,
      nextStatus,
      effectiveStatus: updatedInquiry?.effectiveStatus ?? nextStatus,
    };
  });

  // A won/lost inquiry is terminal: stop any recurring follow-up series that
  // was set to end when the linked item reaches a terminal status.
  if (result?.changed) {
    await terminateRecurringFollowUpsForRecords({
      businessId,
      records: [{ inquiryId, newStatus: nextStatus }],
    });
  }

  return result;
}

