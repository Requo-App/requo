/** Invoice detail queries: single-record core/items/payments slices, whole-record composer, quote lookup, activity. */
import "server-only";

import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

import { db } from "@/lib/db/client";
import { activityLogs, invoiceLineItems, invoices, payments, user } from "@/lib/db/schema";
import type { InvoiceDetail, InvoiceDetailCore, InvoiceLineItemView, PaymentView } from "@/features/invoices/types";
import type { InvoiceStatus } from "@/lib/db/schema/invoices";
import { calculateInvoicePaymentState } from "@/features/invoices/utils";
import { getTodayUtcDateString } from "@/features/quotes/utils";
import { paidAmountSql } from "./queries-sql";
import { getBusinessInvoiceDetailCacheTags, getBusinessInvoiceListCacheTags, hotBusinessCacheLife } from "@/lib/cache/business-tags";
export async function getInvoiceForBusiness({ businessId, invoiceId }: { businessId: string; invoiceId: string }): Promise<InvoiceDetail | null> {
  return getCachedInvoice({ businessId, invoiceId, today: getTodayUtcDateString() });
}

export type LinkedInvoiceSummary = {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
};

export async function getInvoiceIdByQuoteId({
  businessId,
  quoteId,
}: {
  businessId: string;
  quoteId: string;
}): Promise<LinkedInvoiceSummary | null> {
  return getCachedInvoiceByQuote({ businessId, quoteId, today: getTodayUtcDateString() });
}

const getCachedInvoiceByQuote = cache(
  async ({ businessId, quoteId, today }: { businessId: string; quoteId: string; today: string }) => {
    "use cache";
    cacheLife(hotBusinessCacheLife);
    cacheTag(...getBusinessInvoiceListCacheTags(businessId));
    const [row] = await db
      .select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        status: invoices.status,
        totalInCents: invoices.totalInCents,
        dueDate: invoices.dueDate,
        paidInCents: paidAmountSql(),
      })
      .from(invoices)
      .where(
        and(
          eq(invoices.businessId, businessId),
          eq(invoices.quoteId, quoteId),
          isNull(invoices.deletedAt),
          sql`${invoices.status} <> 'voided'`,
        ),
      )
      .orderBy(desc(invoices.createdAt))
      .limit(1);
    if (!row) return null;
    const state = calculateInvoicePaymentState({
      totalInCents: row.totalInCents,
      paidInCents: Number(row.paidInCents ?? 0),
      dueDate: row.dueDate,
      lifecycleStatus: row.status,
      today,
    });
    return { id: row.id, invoiceNumber: row.invoiceNumber, status: state.status } as LinkedInvoiceSummary;
  },
);

/**
 * Cheap core of the invoice detail: the invoice row plus paid/balance
 * totals derived from a scalar payments sum. Paints the page header and
 * the status/amounts section while the line items and the recorded
 * payments stream behind their own boundaries.
 */
const getCachedInvoiceDetailCore = cache(
  async ({
    businessId,
    invoiceId,
    today,
  }: {
    businessId: string;
    invoiceId: string;
    today: string;
  }): Promise<InvoiceDetailCore | null> => {
    "use cache";
    cacheLife(hotBusinessCacheLife);
    cacheTag(...getBusinessInvoiceDetailCacheTags(businessId, invoiceId));
    const [row] = await db.select({
      id: invoices.id,
      invoiceNumber: invoices.invoiceNumber,
      title: invoices.title,
      customerName: invoices.customerName,
      customerEmail: invoices.customerEmail,
      customerContactMethod: invoices.customerContactMethod,
      customerContactHandle: invoices.customerContactHandle,
      currency: invoices.currency,
      issueDate: invoices.issueDate,
      dueDate: invoices.dueDate,
      totalInCents: invoices.totalInCents,
      status: invoices.status,
      quoteId: invoices.quoteId,
      notes: invoices.notes,
      paymentTerms: invoices.paymentTerms,
      subtotalInCents: invoices.subtotalInCents,
      discountInCents: invoices.discountInCents,
      taxInCents: invoices.taxInCents,
      taxLabel: invoices.taxLabel,
      sentAt: invoices.sentAt,
      voidedAt: invoices.voidedAt,
      paidInCents: paidAmountSql(),
    }).from(invoices).where(and(eq(invoices.id, invoiceId), eq(invoices.businessId, businessId), isNull(invoices.deletedAt))).limit(1);
    if (!row) return null;
    const state = calculateInvoicePaymentState({ totalInCents: row.totalInCents, paidInCents: Number(row.paidInCents ?? 0), dueDate: row.dueDate, lifecycleStatus: row.status, today });
    return { ...row, paidInCents: state.paidInCents, balanceInCents: state.balanceInCents, status: state.status };
  },
);

const getCachedInvoiceItems = cache(
  async ({
    businessId,
    invoiceId,
  }: {
    businessId: string;
    invoiceId: string;
  }): Promise<InvoiceLineItemView[]> => {
    "use cache";
    cacheLife(hotBusinessCacheLife);
    cacheTag(...getBusinessInvoiceDetailCacheTags(businessId, invoiceId));
    return db.select({ id: invoiceLineItems.id, description: invoiceLineItems.description, quantity: invoiceLineItems.quantity, unitPriceInCents: invoiceLineItems.unitPriceInCents, lineTotalInCents: invoiceLineItems.lineTotalInCents, position: invoiceLineItems.position }).from(invoiceLineItems).where(and(eq(invoiceLineItems.invoiceId, invoiceId), eq(invoiceLineItems.businessId, businessId))).orderBy(invoiceLineItems.position);
  },
);

const getCachedInvoicePayments = cache(
  async ({
    businessId,
    invoiceId,
  }: {
    businessId: string;
    invoiceId: string;
  }): Promise<PaymentView[]> => {
    "use cache";
    cacheLife(hotBusinessCacheLife);
    cacheTag(...getBusinessInvoiceDetailCacheTags(businessId, invoiceId));
    const paymentRows = await db.select({ id: payments.id, paymentNumber: payments.paymentNumber, amountInCents: payments.amountInCents, paymentDate: payments.paymentDate, method: payments.method, reference: payments.reference, notes: payments.notes, createdAt: payments.createdAt, voidedAt: payments.voidedAt, voidReason: payments.voidReason, source: payments.source, createdByName: user.name }).from(payments).leftJoin(user, eq(payments.createdBy, user.id)).where(and(eq(payments.invoiceId, invoiceId), eq(payments.businessId, businessId))).orderBy(desc(payments.paymentDate), desc(payments.createdAt));
    return paymentRows as PaymentView[];
  },
);

/**
 * Core slice of the invoice detail, for the staged detail page.
 *
 * Shares `getBusinessInvoiceDetailCacheTags` with the aggregate below, so
 * every existing invoice mutation still invalidates it.
 */
export async function getInvoiceDetailCoreForBusiness({ businessId, invoiceId }: { businessId: string; invoiceId: string }): Promise<InvoiceDetailCore | null> {
  return getCachedInvoiceDetailCore({ businessId, invoiceId, today: getTodayUtcDateString() });
}

/** Line items for the invoice detail page's own streaming region. */
export async function getInvoiceItemsForBusiness({ businessId, invoiceId }: { businessId: string; invoiceId: string }): Promise<InvoiceLineItemView[]> {
  return getCachedInvoiceItems({ businessId, invoiceId });
}

/** Recorded payments for the invoice detail page's own streaming region. */
export async function getInvoicePaymentsForBusiness({ businessId, invoiceId }: { businessId: string; invoiceId: string }): Promise<PaymentView[]> {
  return getCachedInvoicePayments({ businessId, invoiceId });
}

/**
 * Whole-record invoice payload.
 *
 * Composes the staged slices above so the print page, the export route,
 * and the invoice actions keep resolving a single record in one call.
 */
const getCachedInvoice = cache(
  async ({ businessId, invoiceId, today }: { businessId: string; invoiceId: string; today: string }): Promise<InvoiceDetail | null> => {
    "use cache";
    cacheLife(hotBusinessCacheLife);
    cacheTag(...getBusinessInvoiceDetailCacheTags(businessId, invoiceId));
    const [core, items, payments] = await Promise.all([
      getCachedInvoiceDetailCore({ businessId, invoiceId, today }),
      getCachedInvoiceItems({ businessId, invoiceId }),
      getCachedInvoicePayments({ businessId, invoiceId }),
    ]);
    if (!core) return null;
    return { ...core, items, payments };
  },
);

export type InvoiceActivityItem = {
  id: string;
  type: string;
  summary: string;
  metadata: Record<string, unknown>;
  actorName: string | null;
  createdAt: Date;
};

export async function getInvoiceActivityForBusiness({
  businessId,
  invoiceId,
  limit = 50,
}: {
  businessId: string;
  invoiceId: string;
  limit?: number;
}): Promise<InvoiceActivityItem[]> {
  "use cache";
  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInvoiceDetailCacheTags(businessId, invoiceId));
  const rows = await db
    .select({
      id: activityLogs.id,
      type: activityLogs.type,
      summary: activityLogs.summary,
      metadata: activityLogs.metadata,
      actorName: user.name,
      createdAt: activityLogs.createdAt,
    })
    .from(activityLogs)
    .leftJoin(user, eq(activityLogs.actorUserId, user.id))
    .where(and(eq(activityLogs.businessId, businessId), sql`${activityLogs.metadata}->>'invoiceId' = ${invoiceId}`))
    .orderBy(desc(activityLogs.createdAt))
    .limit(limit);
  return rows.map((row) => ({ ...row, metadata: (row.metadata ?? {}) as Record<string, unknown> }));
}

