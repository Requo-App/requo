/**
 * Shared invoice-mutation primitives: line totals and activity insertion.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { db } from "@/lib/db/client";
import { newEntityId } from "@/lib/ids";
import { activityLogs } from "@/lib/db/schema";

export function calculateTotals(items: Array<{ description: string; quantity: number; unitPriceInCents: number }>, discountInCents: number, taxInCents: number) {
  const snapshotItems = items.map((item, position) => ({
    id: newEntityId(),
    description: item.description.trim(),
    quantity: item.quantity,
    unitPriceInCents: item.unitPriceInCents,
    lineTotalInCents: item.quantity * item.unitPriceInCents,
    position,
  }));
  const subtotalInCents = snapshotItems.reduce((sum, item) => sum + item.lineTotalInCents, 0);
  return {
    items: snapshotItems,
    subtotalInCents,
    discountInCents,
    taxInCents,
    totalInCents: subtotalInCents - discountInCents + taxInCents,
  };
}

export async function insertInvoiceActivity(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  input: { businessId: string; invoiceId: string; actorUserId?: string | null; type: string; summary: string; metadata?: Record<string, unknown> },
) {
  const now = new Date();
  await tx.insert(activityLogs).values({
    id: newEntityId(),
    businessId: input.businessId,
    actorUserId: input.actorUserId ?? null,
    type: input.type,
    summary: input.summary,
    metadata: { invoiceId: input.invoiceId, ...input.metadata },
    createdAt: now,
    updatedAt: now,
  });
}
