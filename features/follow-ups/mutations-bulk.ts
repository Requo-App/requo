/**
 * Bulk follow-up operations, quote-driven auto-close, and recurring-series
 * termination when linked records reach a terminal status.
 */
import "server-only";

import { and, eq, inArray, isNull, ne, or } from "drizzle-orm";

import {
  createActivityId,
  getFollowUpCategory,
} from "@/features/follow-ups/utils";
import { db } from "@/lib/db/client";
import {
  activityLogs,
  followUps,
} from "@/lib/db/schema";
import { isTerminalQuoteStatus } from "@/lib/quote-status";

import { spawnNextRecurrence } from "./mutations-recurrence";
import { isTerminalInquiryStatus } from "./mutations-shared";
// ---------------------------------------------------------------------------
// Bulk Complete
// ---------------------------------------------------------------------------

export async function bulkCompleteFollowUpsForBusiness({
  businessId,
  followUpIds,
  actorUserId,
  completionNote,
  timezone,
}: {
  businessId: string;
  followUpIds: string[];
  actorUserId: string;
  completionNote?: string | null;
  /** Business timezone — the recorded dates are read in it. */
  timezone?: string;
}): Promise<{ affected: number; inquiryIds: Set<string>; quoteIds: Set<string> }> {
  const now = new Date();
  const inquiryIds = new Set<string>();
  const quoteIds = new Set<string>();
  let affected = 0;

  // Process in a single transaction for consistency
  await db.transaction(async (tx) => {
    const pendingFollowUps = await tx
      .select({
        id: followUps.id,
        inquiryId: followUps.inquiryId,
        quoteId: followUps.quoteId,
        title: followUps.title,
        reason: followUps.reason,
        category: followUps.category,
        channel: followUps.channel,
        assignedToUserId: followUps.assignedToUserId,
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
          eq(followUps.businessId, businessId),
          eq(followUps.status, "pending"),
          isNull(followUps.deletedAt),
          inArray(followUps.id, followUpIds),
        ),
      )
      // Lock the selected rows so a concurrent single-record completion
      // cannot also spawn the next occurrence of the same series.
      .for("update");

    for (const fup of pendingFollowUps) {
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
            eq(followUps.id, fup.id),
            eq(followUps.businessId, businessId),
            eq(followUps.status, "pending"),
          ),
        )
        .returning({ id: followUps.id });

      if (!updated) {
        continue;
      }

      await tx.insert(activityLogs).values({
        id: createActivityId(),
        businessId,
        inquiryId: fup.inquiryId,
        quoteId: fup.quoteId,
        actorUserId,
        type: "follow_up.completed",
        summary: completionNote
          ? `Follow-up completed (bulk): ${completionNote.slice(0, 60)}`
          : "Follow-up completed (bulk).",
        metadata: {
          followUpId: fup.id,
          title: fup.title,
          bulk: true,
          ...(completionNote ? { completionNote } : {}),
        },
        createdAt: now,
        updatedAt: now,
      });

      // A recurring series must survive a bulk completion, exactly as it
      // does when the owner clears the row one at a time.
      await spawnNextRecurrence(tx, {
        businessId,
        actorUserId,
        parent: {
          ...fup,
          category: getFollowUpCategory(fup.category),
        },
        parentFollowUpId: fup.id,
        now,
        timezone,
      });

      if (fup.inquiryId) inquiryIds.add(fup.inquiryId);
      if (fup.quoteId) quoteIds.add(fup.quoteId);
      affected++;
    }
  });

  return { affected, inquiryIds, quoteIds };
}

// ---------------------------------------------------------------------------
// Bulk Skip
// ---------------------------------------------------------------------------

export async function bulkSkipFollowUpsForBusiness({
  businessId,
  followUpIds,
  actorUserId,
}: {
  businessId: string;
  followUpIds: string[];
  actorUserId: string;
}): Promise<{ affected: number; inquiryIds: Set<string>; quoteIds: Set<string> }> {
  const now = new Date();
  const inquiryIds = new Set<string>();
  const quoteIds = new Set<string>();
  let affected = 0;

  await db.transaction(async (tx) => {
    const pendingFollowUps = await tx
      .select({
        id: followUps.id,
        inquiryId: followUps.inquiryId,
        quoteId: followUps.quoteId,
        title: followUps.title,
      })
      .from(followUps)
      .where(
        and(
          eq(followUps.businessId, businessId),
          eq(followUps.status, "pending"),
          isNull(followUps.deletedAt),
          inArray(followUps.id, followUpIds),
        ),
      )
      .for("update");

    for (const fup of pendingFollowUps) {
      const [updated] = await tx
        .update(followUps)
        .set({
          status: "skipped",
          skippedAt: now,
          completedAt: null,
          snoozedUntil: null,
          updatedAt: now,
        })
        .where(
          and(
            eq(followUps.id, fup.id),
            eq(followUps.businessId, businessId),
            eq(followUps.status, "pending"),
          ),
        )
        .returning({ id: followUps.id });

      if (!updated) {
        continue;
      }

      await tx.insert(activityLogs).values({
        id: createActivityId(),
        businessId,
        inquiryId: fup.inquiryId,
        quoteId: fup.quoteId,
        actorUserId,
        type: "follow_up.skipped",
        summary: "Follow-up skipped (bulk).",
        metadata: {
          followUpId: fup.id,
          title: fup.title,
          bulk: true,
        },
        createdAt: now,
        updatedAt: now,
      });

      if (fup.inquiryId) inquiryIds.add(fup.inquiryId);
      if (fup.quoteId) quoteIds.add(fup.quoteId);
      affected++;
    }
  });

  return { affected, inquiryIds, quoteIds };
}

// ---------------------------------------------------------------------------
// Auto-close: skip pending follow-ups when a quote is accepted/rejected
// ---------------------------------------------------------------------------

export async function autoCloseFollowUpsForQuote({
  businessId,
  quoteId,
  reason,
}: {
  businessId: string;
  quoteId: string;
  reason: "quote_accepted" | "quote_rejected";
}): Promise<number> {
  const now = new Date();
  const reasonLabel = reason === "quote_accepted" ? "Quote accepted" : "Quote declined";

  const pendingFollowUps = await db
    .select({
      id: followUps.id,
      inquiryId: followUps.inquiryId,
      title: followUps.title,
    })
    .from(followUps)
    .where(
      and(
        eq(followUps.businessId, businessId),
        eq(followUps.quoteId, quoteId),
        eq(followUps.status, "pending"),
        isNull(followUps.deletedAt),
      ),
    );

  if (!pendingFollowUps.length) {
    return 0;
  }

  await db.transaction(async (tx) => {
    for (const fup of pendingFollowUps) {
      await tx
        .update(followUps)
        .set({
          status: "skipped",
          skippedAt: now,
          completionNote: `Auto-closed: ${reasonLabel}`,
          snoozedUntil: null,
          updatedAt: now,
        })
        .where(
          and(
            eq(followUps.id, fup.id),
            eq(followUps.businessId, businessId),
          ),
        );

      await tx.insert(activityLogs).values({
        id: createActivityId(),
        businessId,
        inquiryId: fup.inquiryId,
        quoteId,
        actorUserId: null,
        type: "follow_up.auto_closed",
        summary: `Follow-up auto-closed: ${reasonLabel}.`,
        metadata: {
          followUpId: fup.id,
          title: fup.title,
          reason,
        },
        createdAt: now,
        updatedAt: now,
      });
    }
  });

  return pendingFollowUps.length;
}

// ---------------------------------------------------------------------------
// Check and terminate recurring follow-ups when linked item reaches terminal status
// ---------------------------------------------------------------------------

/**
 * Batch variant of {@link terminateRecurringFollowUpsForRecords}: stops every
 * recurring series that is linked to one of the records that just reached a
 * terminal status. Used by the bulk inquiry/quote status sweeps.
 */
export async function terminateRecurringFollowUpsForRecords({
  businessId,
  records,
}: {
  businessId: string;
  records: {
    inquiryId?: string | null;
    quoteId?: string | null;
    newStatus: string;
  }[];
}): Promise<number> {
  const terminal = records.filter((record) => {
    if (record.inquiryId) {
      return isTerminalInquiryStatus(record.newStatus);
    }

    if (record.quoteId) {
      return isTerminalQuoteStatus(record.newStatus);
    }

    return false;
  });

  if (terminal.length === 0) {
    return 0;
  }

  const now = new Date();
  const inquiryIds = terminal
    .map((record) => record.inquiryId)
    .filter((id): id is string => Boolean(id));
  const quoteIds = terminal
    .map((record) => record.quoteId)
    .filter((id): id is string => Boolean(id));

  const statusByInquiry = new Map(
    terminal
      .filter((record) => record.inquiryId)
      .map((record) => [record.inquiryId as string, record.newStatus]),
  );
  const statusByQuote = new Map(
    terminal
      .filter((record) => record.quoteId)
      .map((record) => [record.quoteId as string, record.newStatus]),
  );

  return db.transaction(async (tx) => {
    let terminated = 0;

    const conditions = [
      eq(followUps.businessId, businessId),
      eq(followUps.status, "pending"),
      eq(followUps.terminationCondition, "terminal_status"),
      ne(followUps.recurrence, "none"),
      isNull(followUps.deletedAt),
    ];

    // A batch may carry inquiry records, quote records, or both. The id
    // predicate is an OR, otherwise a row would have to satisfy both.
    const idConditions = [];

    if (inquiryIds.length > 0) {
      idConditions.push(inArray(followUps.inquiryId, inquiryIds));
    }

    if (quoteIds.length > 0) {
      idConditions.push(inArray(followUps.quoteId, quoteIds));
    }

    if (idConditions.length > 0) {
      conditions.push(or(...idConditions)!);
    }

    const pendingRecurring = await tx
      .select({
        id: followUps.id,
        inquiryId: followUps.inquiryId,
        quoteId: followUps.quoteId,
        title: followUps.title,
      })
      .from(followUps)
      .where(and(...conditions))
      .for("update");

    if (pendingRecurring.length === 0) {
      return 0;
    }

    for (const fup of pendingRecurring) {
      // A quote-linked follow-up also carries the quote's inquiry id, so the
      // quote status is looked up first — the quote is the record that
      // actually reached a terminal status in the quote paths.
      const quoteStatus = fup.quoteId
        ? statusByQuote.get(fup.quoteId)
        : undefined;
      const inquiryStatus = fup.inquiryId
        ? statusByInquiry.get(fup.inquiryId)
        : undefined;
      const newStatus = quoteStatus ?? inquiryStatus;

      if (!newStatus) {
        continue;
      }

      const reasonLabel = quoteStatus
        ? `Quote reached terminal status: ${newStatus}`
        : `Inquiry reached terminal status: ${newStatus}`;

      const [updated] = await tx
        .update(followUps)
        .set({
          status: "skipped",
          skippedAt: now,
          completionNote: `Auto-terminated: ${reasonLabel}`,
          snoozedUntil: null,
          updatedAt: now,
        })
        .where(
          and(
            eq(followUps.id, fup.id),
            eq(followUps.businessId, businessId),
            eq(followUps.status, "pending"),
          ),
        )
        .returning({ id: followUps.id });

      if (!updated) {
        continue;
      }

      terminated++;

      await tx.insert(activityLogs).values({
        id: createActivityId(),
        businessId,
        inquiryId: fup.inquiryId,
        quoteId: fup.quoteId,
        actorUserId: null,
        type: "follow_up.auto_closed",
        summary: `Recurring follow-up terminated: ${reasonLabel}.`,
        metadata: {
          followUpId: fup.id,
          title: fup.title,
          reason: "terminal_status",
          newStatus,
        },
        createdAt: now,
        updatedAt: now,
      });
    }

    return terminated;
  });
}

