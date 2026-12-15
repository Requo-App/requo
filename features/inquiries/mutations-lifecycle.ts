/**
 * Single-record lifecycle: mark viewed, archive, unarchive, and delete,
 * each with audit/activity/notification side effects.
 */
import "server-only";

import { db } from "@/lib/db/client";
import { writeAuditLog } from "@/features/audit/mutations";
import { newEntityId } from "@/lib/ids";
import {
  activityLogs,
  businesses,
  inquiries,
} from "@/lib/db/schema";
import { terminateRecurringFollowUpsForRecords } from "@/features/follow-ups/mutations";
import { and, eq, isNull } from "drizzle-orm";

import {
  normalizeLegacyArchivedInquiryStatus,
  type UpdateInquiryRecordStateForBusinessInput,
} from "./mutations-shared";
export async function markInquiryViewedForBusiness({
  businessId,
  inquiryId,
  actorUserId,
}: {
  businessId: string;
  inquiryId: string;
  actorUserId: string | null;
}): Promise<{ marked: boolean }> {
  const now = new Date();

  const updated = await db
    .update(inquiries)
    .set({
      firstViewedAt: now,
      firstViewedBy: actorUserId,
      updatedAt: now,
    })
    .where(
      and(
        eq(inquiries.id, inquiryId),
        eq(inquiries.businessId, businessId),
        isNull(inquiries.firstViewedAt),
        isNull(inquiries.deletedAt),
      ),
    )
    .returning({ id: inquiries.id });

  return { marked: updated.length > 0 };
}

export async function archiveInquiryForBusiness({
  businessId,
  inquiryId,
  actorUserId,
}: UpdateInquiryRecordStateForBusinessInput) {
  const now = new Date();

  const result = await db.transaction(async (tx) => {
    const [existingInquiry] = await tx
      .select({
        id: inquiries.id,
        status: inquiries.status,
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
        locked: false,
      };
    }

    await tx
      .update(inquiries)
      .set({
        archivedAt: now,
        archivedBy: actorUserId,
        updatedAt: now,
      })
      .where(and(eq(inquiries.id, inquiryId), eq(inquiries.businessId, businessId)));

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      inquiryId,
      actorUserId,
      type: "inquiry.archived",
      summary: "Inquiry archived.",
      metadata: {
        previousStatus: existingInquiry.status,
      },
      createdAt: now,
      updatedAt: now,
    });

    await writeAuditLog(tx, {
      businessId: existingInquiry.businessId,
      actorUserId,
      entityType: "request",
      entityId: inquiryId,
      action: "request.archived",
      metadata: {
        customerName: existingInquiry.customerName,
      },
      createdAt: now,
    });

    return {
      changed: true,
      locked: false,
    };
  });

  // Archiving is terminal for the inquiry, so recurring follow-up series
  // linked to it stop instead of resurfacing as overdue work.
  if (result?.changed) {
    await terminateRecurringFollowUpsForRecords({
      businessId,
      records: [{ inquiryId, newStatus: "archived" }],
    });
  }

  return result;
}

export async function unarchiveInquiryForBusiness({
  businessId,
  inquiryId,
  actorUserId,
}: UpdateInquiryRecordStateForBusinessInput) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingInquiry] = await tx
      .select({
        id: inquiries.id,
        status: inquiries.status,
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

    const nextStatus = normalizeLegacyArchivedInquiryStatus(existingInquiry.status);

    if (!existingInquiry.archivedAt && nextStatus === existingInquiry.status) {
      return {
        changed: false,
        locked: false,
      };
    }

    await tx
      .update(inquiries)
      .set({
        status: nextStatus,
        archivedAt: null,
        archivedBy: null,
        updatedAt: now,
      })
      .where(and(eq(inquiries.id, inquiryId), eq(inquiries.businessId, businessId)));

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      inquiryId,
      actorUserId,
      type: "inquiry.unarchived",
      summary: "Inquiry restored to active.",
      metadata: {
        previousStatus: existingInquiry.status,
        restoredStatus: nextStatus,
      },
      createdAt: now,
      updatedAt: now,
    });

    return {
      changed: true,
      locked: false,
      status: nextStatus,
    };
  });
}

export async function deleteInquiryForBusiness({
  businessId,
  inquiryId,
  actorUserId,
}: UpdateInquiryRecordStateForBusinessInput) {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [existingInquiry] = await tx
      .select({
        id: inquiries.id,
        status: inquiries.status,
        archivedAt: inquiries.archivedAt,
        deletedAt: inquiries.deletedAt,
        businessId: businesses.id,
        customerName: inquiries.customerName,
      })
      .from(inquiries)
      .innerJoin(businesses, eq(inquiries.businessId, businesses.id))
      .where(and(eq(inquiries.id, inquiryId), eq(inquiries.businessId, businessId)))
      .limit(1);

    if (!existingInquiry) {
      return null;
    }

    if (existingInquiry.deletedAt) {
      return {
        changed: false,
        locked: false,
      };
    }

    await tx
      .update(inquiries)
      .set({
        deletedAt: now,
        deletedBy: actorUserId,
        updatedAt: now,
      })
      .where(and(eq(inquiries.id, inquiryId), eq(inquiries.businessId, businessId)));

    await tx.insert(activityLogs).values({
      id: newEntityId(),
      businessId,
      inquiryId,
      actorUserId,
      type: "inquiry.deleted",
      summary: "Inquiry deleted.",
      metadata: {
        previousStatus: existingInquiry.status,
      },
      createdAt: now,
      updatedAt: now,
    });

    await writeAuditLog(tx, {
      businessId: existingInquiry.businessId,
      actorUserId,
      entityType: "request",
      entityId: inquiryId,
      action: "request.deleted",
      metadata: {
        customerName: existingInquiry.customerName,
      },
      createdAt: now,
    });

    return {
      changed: true,
      locked: false,
    };
  });
}

// --- Bulk Mutations ---

