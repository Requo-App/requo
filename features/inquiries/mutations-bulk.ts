/**
 * Bulk inquiry operations: archive, delete, status change, and unarchive
 * with per-record side effects and aggregate results.
 */
import "server-only";

import { db } from "@/lib/db/client";
import { writeAuditLog } from "@/features/audit/mutations";
import { newEntityId } from "@/lib/ids";
import {
  activityLogs,
  inquiries,
} from "@/lib/db/schema";
import { terminateRecurringFollowUpsForRecords } from "@/features/follow-ups/mutations";
import { getInquiryStatusLabel } from "@/features/inquiries/utils";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";

// --- Bulk Mutations ---

export async function bulkArchiveInquiriesForBusiness({
  businessId,
  inquiryIds,
  actorUserId,
}: {
  businessId: string;
  inquiryIds: string[];
  actorUserId: string;
}): Promise<{ affected: number; skipped: number }> {
  const now = new Date();

  const result = await db.transaction(async (tx) => {
    const result = await tx
      .update(inquiries)
      .set({
        archivedAt: now,
        archivedBy: actorUserId,
        updatedAt: now,
      })
      .where(
        and(
          eq(inquiries.businessId, businessId),
          inArray(inquiries.id, inquiryIds),
          isNull(inquiries.archivedAt),
          isNull(inquiries.deletedAt),
        ),
      )
      .returning({
        id: inquiries.id,
        status: inquiries.status,
        customerName: inquiries.customerName,
      });

    if (result.length > 0) {
      await tx.insert(activityLogs).values(
        result.map((row) => ({
          id: newEntityId(),
          businessId,
          inquiryId: row.id,
          actorUserId,
          type: "inquiry.archived",
          summary: "Inquiry archived.",
          metadata: {
            previousStatus: row.status,
          },
          createdAt: now,
          updatedAt: now,
        })),
      );

      for (const row of result) {
        await writeAuditLog(tx, {
          businessId,
          actorUserId,
          entityType: "request",
          entityId: row.id,
          action: "request.archived",
          metadata: {
            customerName: row.customerName,
          },
          createdAt: now,
        });
      }
    }

    return {
      affected: result.length,
      skipped: inquiryIds.length - result.length,
      archivedIds: result.map((row) => row.id),
    };
  });

  // Archiving is terminal: stop the recurring series linked to those inquiries.
  await terminateRecurringFollowUpsForRecords({
    businessId,
    records: result.archivedIds.map((id) => ({
      inquiryId: id,
      newStatus: "archived",
    })),
  });

  return { affected: result.affected, skipped: result.skipped };
}

export async function bulkDeleteInquiriesForBusiness({
  businessId,
  inquiryIds,
  actorUserId,
}: {
  businessId: string;
  inquiryIds: string[];
  actorUserId: string;
}): Promise<{ affected: number; skipped: number }> {
  const now = new Date();

  return db.transaction(async (tx) => {
    const result = await tx
      .update(inquiries)
      .set({
        deletedAt: now,
        deletedBy: actorUserId,
        updatedAt: now,
      })
      .where(
        and(
          eq(inquiries.businessId, businessId),
          inArray(inquiries.id, inquiryIds),
          isNull(inquiries.deletedAt),
        ),
      )
      .returning({
        id: inquiries.id,
        status: inquiries.status,
        customerName: inquiries.customerName,
      });

    if (result.length > 0) {
      await tx.insert(activityLogs).values(
        result.map((row) => ({
          id: newEntityId(),
          businessId,
          inquiryId: row.id,
          actorUserId,
          type: "inquiry.deleted",
          summary: "Inquiry deleted.",
          metadata: {
            previousStatus: row.status,
          },
          createdAt: now,
          updatedAt: now,
        })),
      );

      for (const row of result) {
        await writeAuditLog(tx, {
          businessId,
          actorUserId,
          entityType: "request",
          entityId: row.id,
          action: "request.deleted",
          metadata: {
            customerName: row.customerName,
          },
          createdAt: now,
        });
      }
    }

    return {
      affected: result.length,
      skipped: inquiryIds.length - result.length,
    };
  });
}

export async function bulkChangeInquiryStatusForBusiness({
  businessId,
  inquiryIds,
  actorUserId,
  targetStatus,
}: {
  businessId: string;
  inquiryIds: string[];
  actorUserId: string;
  targetStatus: "new" | "quoted" | "waiting" | "won" | "lost";
}): Promise<{ affected: number; skipped: number }> {
  const now = new Date();

  const result = await db.transaction(async (tx) => {
    const previousRows = await tx
      .select({ id: inquiries.id, status: inquiries.status })
      .from(inquiries)
      .where(
        and(
          eq(inquiries.businessId, businessId),
          inArray(inquiries.id, inquiryIds),
          isNull(inquiries.archivedAt),
          isNull(inquiries.deletedAt),
        ),
      );
    const previousById = new Map(previousRows.map((row) => [row.id, row.status]));

    // Only update non-archived, non-deleted inquiries
    const result = await tx
      .update(inquiries)
      .set({
        status: targetStatus,
        updatedAt: now,
      })
      .where(
        and(
          eq(inquiries.businessId, businessId),
          inArray(inquiries.id, inquiryIds),
          isNull(inquiries.archivedAt),
          isNull(inquiries.deletedAt),
        ),
      )
      .returning({ id: inquiries.id });

    // Mirror single-record semantics: already-at-target rows count as
    // affected (preserved contract) but receive no success event.
    const changed = result.filter(
      (row) => previousById.get(row.id) !== targetStatus,
    );

    if (changed.length > 0) {
      await tx.insert(activityLogs).values(
        changed.map((row) => {
          const previousStatus = previousById.get(row.id) ?? targetStatus;
          return {
            id: newEntityId(),
            businessId,
            inquiryId: row.id,
            actorUserId,
            type: "inquiry.status_changed",
            summary: `Inquiry moved from ${getInquiryStatusLabel(
              previousStatus,
            )} to ${getInquiryStatusLabel(targetStatus)}.`,
            metadata: {
              previousStatus,
              nextStatus: targetStatus,
            },
            createdAt: now,
            updatedAt: now,
          };
        }),
      );
    }

    return {
      affected: result.length,
      skipped: inquiryIds.length - result.length,
      changedIds: changed.map((row) => row.id),
    };
  });

  // Stop the recurring series of every inquiry that just became terminal.
  await terminateRecurringFollowUpsForRecords({
    businessId,
    records: result.changedIds.map((id) => ({
      inquiryId: id,
      newStatus: targetStatus,
    })),
  });

  return { affected: result.affected, skipped: result.skipped };
}

export async function bulkUnarchiveInquiriesForBusiness({
  businessId,
  inquiryIds,
  actorUserId,
}: {
  businessId: string;
  inquiryIds: string[];
  actorUserId: string;
}): Promise<{ affected: number; skipped: number }> {
  const now = new Date();

  return db.transaction(async (tx) => {
    const previousRows = await tx
      .select({ id: inquiries.id, status: inquiries.status })
      .from(inquiries)
      .where(
        and(
          eq(inquiries.businessId, businessId),
          inArray(inquiries.id, inquiryIds),
          isNotNull(inquiries.archivedAt),
          isNull(inquiries.deletedAt),
        ),
      );
    const previousById = new Map(previousRows.map((row) => [row.id, row.status]));

    const cleared = await tx
      .update(inquiries)
      .set({
        archivedAt: null,
        archivedBy: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(inquiries.businessId, businessId),
          inArray(inquiries.id, inquiryIds),
          isNotNull(inquiries.archivedAt),
          isNull(inquiries.deletedAt),
        ),
      )
      .returning({ id: inquiries.id });

    if (cleared.length === 0) {
      return { affected: 0, skipped: inquiryIds.length };
    }

    // Legacy rows archived under the old "archived" status restore as "waiting",
    // mirroring `unarchiveInquiryForBusiness`.
    await tx
      .update(inquiries)
      .set({ status: "waiting", updatedAt: now })
      .where(
        and(
          eq(inquiries.businessId, businessId),
          inArray(
            inquiries.id,
            cleared.map((row) => row.id),
          ),
          eq(inquiries.status, "archived"),
        ),
      );

    await tx.insert(activityLogs).values(
      cleared.map((row) => {
        const previousStatus = previousById.get(row.id) ?? "new";
        const restoredStatus =
          previousStatus === "archived" ? "waiting" : previousStatus;
        return {
          id: newEntityId(),
          businessId,
          inquiryId: row.id,
          actorUserId,
          type: "inquiry.unarchived",
          summary: "Inquiry restored to active.",
          metadata: {
            previousStatus,
            restoredStatus,
          },
          createdAt: now,
          updatedAt: now,
        };
      }),
    );

    return {
      affected: cleared.length,
      skipped: inquiryIds.length - cleared.length,
    };
  });
}

