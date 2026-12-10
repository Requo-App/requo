/**
 * Invoice drafting: create (incl. quote conversion) and draft updates.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { and, eq, isNull, sql } from "drizzle-orm";

import { writeAuditLog } from "@/features/audit/mutations";
import { db } from "@/lib/db/client";
import { newEntityId } from "@/lib/ids";
import {
  invoiceLineItems,
  invoices,
  quoteItems,
  quotes,
} from "@/lib/db/schema";

import { calculateTotals, insertInvoiceActivity } from "./mutations-shared";

function nextInvoiceNumber(sequence: number | null | undefined) {
  const safe = typeof sequence === "number" && Number.isFinite(sequence) ? Math.max(0, Math.trunc(sequence)) : 0;
  return `INV-${String(safe + 1).padStart(6, "0")}`;
}

function isUniqueInvoiceConflict(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505" &&
    ("constraint_name" in error && (error.constraint_name === "invoices_business_invoice_number_unique" || error.constraint_name === "invoices_business_quote_active_unique"));
}

type CreateInvoiceInput = {
  businessId: string;
  actorUserId: string;
  quoteId?: string | null;
  title: string;
  customerName: string;
  customerEmail?: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  currency: string;
  issueDate: string;
  dueDate: string;
  notes?: string | null;
  paymentTerms?: string | null;
  discountInCents: number;
  taxInCents: number;
  taxLabel?: string | null;
  items: Array<{ description: string; quantity: number; unitPriceInCents: number }>;
};

export async function createInvoiceForBusiness(input: CreateInvoiceInput) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const result = await db.transaction(async (tx) => {
        let sourceQuote: typeof quotes.$inferSelect | null = null;
        let sourceItems: Array<typeof quoteItems.$inferSelect> = [];

        if (input.quoteId) {
          const [quote] = await tx.select().from(quotes).where(and(eq(quotes.id, input.quoteId), eq(quotes.businessId, input.businessId), isNull(quotes.deletedAt))).limit(1);
          if (!quote || quote.status !== "accepted") return { error: "Only accepted quotes can be converted into invoices." } as const;
          sourceQuote = quote;

          const existing = await tx.select({ id: invoices.id, invoiceNumber: invoices.invoiceNumber }).from(invoices).where(and(eq(invoices.businessId, input.businessId), eq(invoices.quoteId, input.quoteId), isNull(invoices.deletedAt), sql`${invoices.status} <> 'voided'`)).limit(1);
          if (existing[0]) return { id: existing[0].id, invoiceNumber: existing[0].invoiceNumber, existing: true } as const;

          sourceItems = await tx.select().from(quoteItems).where(and(eq(quoteItems.businessId, input.businessId), eq(quoteItems.quoteId, input.quoteId))).orderBy(quoteItems.position);
        }

        // P5 prefill: the latest approved schedule version maps 1:1 to
        // draft invoice lines for owner review. Display only — no linkage.
        let schedulePrefill: { scheduleId: string; version: number } | null = null;
        let items = input.quoteId && sourceQuote
          ? sourceItems.map((item) => ({ description: item.description, quantity: item.quantity, unitPriceInCents: item.unitPriceInCents }))
          : input.items;

        if (input.quoteId && sourceQuote) {
          const { resolveSchedulePrefillLines } = await import("@/features/payment-schedules/mutations");
          const prefill = await resolveSchedulePrefillLines({
            businessId: input.businessId,
            quoteId: input.quoteId,
          });

          if (prefill) {
            items = prefill.lines;
            schedulePrefill = { scheduleId: prefill.scheduleId, version: prefill.version };

            const { recordAnalyticsEvent } = await import("@/features/analytics/tracking");
            const { hashOpaqueToken } = await import("@/lib/security/tokens");

            await recordAnalyticsEvent({
              businessId: input.businessId,
              quoteId: input.quoteId,
              eventType: "schedule_prefill_used",
              visitorHash: hashOpaqueToken(`${input.businessId}:${input.actorUserId}`),
              metadata: { scheduleId: prefill.scheduleId, actor: "user" },
            }).catch(() => undefined);
          }
        }

        const discountInCents = input.quoteId && sourceQuote ? sourceQuote.discountInCents : input.discountInCents;
        const taxInCents = input.quoteId && sourceQuote ? sourceQuote.taxInCents : input.taxInCents;
        const taxLabel = input.quoteId && sourceQuote ? sourceQuote.taxLabel : (input.taxLabel ?? null);
        const totals = calculateTotals(items, discountInCents, taxInCents);
        const [latest] = await tx.select({ latest: sql<number>`coalesce(max((nullif(substring(${invoices.invoiceNumber} from '[0-9]+$'), ''))::integer), 0)` }).from(invoices).where(eq(invoices.businessId, input.businessId));
        const invoiceNumber = nextInvoiceNumber(latest?.latest);
        const id = newEntityId();
        const now = new Date();

        await tx.insert(invoices).values({
          id,
          businessId: input.businessId,
          quoteId: input.quoteId ?? null,
          invoiceNumber,
          title: input.title,
          customerName: input.customerName,
          customerEmail: input.customerEmail ?? null,
          customerContactMethod: input.customerContactMethod,
          customerContactHandle: input.customerContactHandle,
          currency: input.currency,
          issueDate: input.issueDate,
          dueDate: input.dueDate,
          status: "draft",
          notes: input.notes ?? null,
          paymentTerms: input.paymentTerms ?? null,
          subtotalInCents: totals.subtotalInCents,
          discountInCents: totals.discountInCents,
          taxInCents: totals.taxInCents,
          taxLabel,
          totalInCents: totals.totalInCents,
          createdBy: input.actorUserId,
          createdAt: now,
          updatedAt: now,
        });
        await tx.insert(invoiceLineItems).values(totals.items.map((item) => ({ ...item, businessId: input.businessId, invoiceId: id, createdAt: now, updatedAt: now })));
        await insertInvoiceActivity(tx, { businessId: input.businessId, invoiceId: id, actorUserId: input.actorUserId, type: "invoice.created", summary: `Draft invoice ${invoiceNumber} created.`, metadata: { invoiceNumber, quoteId: input.quoteId ?? null, schedulePrefill } });
        await writeAuditLog(tx, { businessId: input.businessId, actorUserId: input.actorUserId, entityType: "invoice", entityId: id, action: "invoice.created", metadata: { invoiceNumber, quoteId: input.quoteId ?? null, customerName: input.customerName } });
        return { id, invoiceNumber, existing: false } as const;
      });

      if ("error" in result) return result;
      return result;
    } catch (error) {
      if (attempt < 4 && isUniqueInvoiceConflict(error)) continue;
      throw error;
    }
  }
  throw new Error("Failed to allocate a unique invoice number.");
}

type UpdateInvoiceDraftInput = {
  businessId: string;
  invoiceId: string;
  actorUserId: string;
  title: string;
  customerName: string;
  customerEmail?: string | null;
  issueDate: string;
  dueDate: string;
  notes?: string | null;
  paymentTerms?: string | null;
  discountInCents: number;
  taxInCents: number;
  taxLabel?: string | null;
  items: Array<{ description: string; quantity: number; unitPriceInCents: number }>;
};

export async function updateInvoiceDraftForBusiness(input: UpdateInvoiceDraftInput) {
  return db.transaction(async (tx) => {
    const [invoice] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, input.invoiceId), eq(invoices.businessId, input.businessId), isNull(invoices.deletedAt)))
      .for("update");
    if (!invoice) return null;
    if (invoice.status !== "draft") return { error: "Only draft invoices can be edited." } as const;

    const now = new Date();
    if (invoice.quoteId) {
      await tx
        .update(invoices)
        .set({
          title: input.title,
          customerName: input.customerName,
          customerEmail: input.customerEmail ?? null,
          issueDate: input.issueDate,
          dueDate: input.dueDate,
          notes: input.notes ?? null,
          paymentTerms: input.paymentTerms ?? null,
          updatedAt: now,
        })
        .where(and(eq(invoices.id, input.invoiceId), eq(invoices.businessId, input.businessId)));
    } else {
      const totals = calculateTotals(input.items, input.discountInCents, input.taxInCents);
      await tx
        .update(invoices)
        .set({
          title: input.title,
          customerName: input.customerName,
          customerEmail: input.customerEmail ?? null,
          issueDate: input.issueDate,
          dueDate: input.dueDate,
          notes: input.notes ?? null,
          paymentTerms: input.paymentTerms ?? null,
          subtotalInCents: totals.subtotalInCents,
          discountInCents: totals.discountInCents,
          taxInCents: totals.taxInCents,
          taxLabel: input.taxLabel ?? null,
          totalInCents: totals.totalInCents,
          updatedAt: now,
        })
        .where(and(eq(invoices.id, input.invoiceId), eq(invoices.businessId, input.businessId)));
      await tx.delete(invoiceLineItems).where(and(eq(invoiceLineItems.invoiceId, input.invoiceId), eq(invoiceLineItems.businessId, input.businessId)));
      await tx.insert(invoiceLineItems).values(
        totals.items.map((item) => ({ ...item, businessId: input.businessId, invoiceId: input.invoiceId, createdAt: now, updatedAt: now })),
      );
    }
    await insertInvoiceActivity(tx, {
      businessId: input.businessId,
      invoiceId: input.invoiceId,
      actorUserId: input.actorUserId,
      type: "invoice.updated",
      summary: `Draft invoice ${invoice.invoiceNumber} updated.`,
      metadata: { invoiceNumber: invoice.invoiceNumber },
    });
    await writeAuditLog(tx, {
      businessId: input.businessId,
      actorUserId: input.actorUserId,
      entityType: "invoice",
      entityId: input.invoiceId,
      action: "invoice.updated",
      metadata: { invoiceNumber: invoice.invoiceNumber, customerName: input.customerName },
      createdAt: now,
    });
    return { changed: true, invoiceNumber: invoice.invoiceNumber } as const;
  });
}
