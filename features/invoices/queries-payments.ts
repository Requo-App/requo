/** Payment queries: list conditions, paginated payments, payment detail. */
import "server-only";

import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { db } from "@/lib/db/client";
import { invoices, payments, user } from "@/lib/db/schema";
import type { PaymentDetailView, PaymentListFilters, PaymentListItem } from "@/features/invoices/types";
import { calculateInvoicePaymentState } from "@/features/invoices/utils";

import { getBusinessInvoiceListCacheTags, hotBusinessCacheLife } from "@/lib/cache/business-tags";

function buildPaymentListConditions(businessId: string, filters: Omit<PaymentListFilters, "page">) {
  const conditions = [eq(payments.businessId, businessId)];
  if (filters.status === "recorded") conditions.push(isNull(payments.voidedAt));
  if (filters.status === "voided") conditions.push(sql`${payments.voidedAt} is not null`);
  if (filters.method !== "all") conditions.push(eq(payments.method, filters.method));
  if (filters.from) conditions.push(sql`${payments.paymentDate} >= ${filters.from}`);
  if (filters.to) conditions.push(sql`${payments.paymentDate} <= ${filters.to}`);
  if (filters.invoiceId) conditions.push(eq(payments.invoiceId, filters.invoiceId));
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(payments.paymentNumber, pattern),
        ilike(payments.reference, pattern),
        ilike(invoices.invoiceNumber, pattern),
        ilike(invoices.customerName, pattern),
      )!,
    );
  }
  return conditions;
}

export type PaymentListPage = {
  items: PaymentListItem[];
  total: number;
};

export async function getPaymentListForBusiness({
  businessId,
  filters,
  page = 1,
  pageSize = 20,
}: {
  businessId: string;
  filters: PaymentListFilters;
  page?: number;
  pageSize?: number;
}): Promise<PaymentListPage> {
  "use cache";
  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInvoiceListCacheTags(businessId));
  const { page: _page, ...where } = filters;
  const conditions = buildPaymentListConditions(businessId, where);
  const [rows, [count]] = await Promise.all([
    db
      .select({
        id: payments.id,
        paymentNumber: payments.paymentNumber,
        invoiceId: payments.invoiceId,
        invoiceNumber: invoices.invoiceNumber,
        customerName: invoices.customerName,
        currency: invoices.currency,
        amountInCents: payments.amountInCents,
        paymentDate: payments.paymentDate,
        method: payments.method,
        reference: payments.reference,
        voidedAt: payments.voidedAt,
        recordedByName: user.name,
        createdAt: payments.createdAt,
      })
      .from(payments)
      .innerJoin(invoices, and(eq(invoices.id, payments.invoiceId), eq(invoices.businessId, businessId)))
      .leftJoin(user, eq(payments.createdBy, user.id))
      .where(and(...conditions))
      .orderBy(desc(payments.paymentDate), desc(payments.createdAt))
      .limit(pageSize)
      .offset(Math.max(0, (page - 1) * pageSize)),
    db
      .select({ value: sql<number>`count(*)` })
      .from(payments)
      .innerJoin(invoices, and(eq(invoices.id, payments.invoiceId), eq(invoices.businessId, businessId)))
      .where(and(...conditions)),
  ]);
  return {
    items: rows.map((row) => ({
      ...row,
      status: row.voidedAt ? ("voided" as const) : ("recorded" as const),
    })),
    total: Number(count?.value ?? 0),
  };
}

/**
 * Page slice of the payment list — mirrors `getInvoiceListPageForBusiness`
 * so the payments page can prefetch a cached page window like the other
 * list pages. Thin wrapper over `getPaymentListForBusiness` (shared cache).
 */
export async function getPaymentListPageForBusiness({ businessId, filters, page = 1, pageSize = 20 }: { businessId: string; filters: Omit<PaymentListFilters, "page">; page?: number; pageSize?: number }): Promise<PaymentListItem[]> {
  const { items } = await getPaymentListForBusiness({ businessId, filters: { ...filters, page }, page, pageSize });
  return items;
}

/** Result count for the payment list's toolbar and pagination. */
export async function getPaymentListCountForBusiness({ businessId, filters }: { businessId: string; filters: Omit<PaymentListFilters, "page"> }): Promise<number> {
  const { total } = await getPaymentListForBusiness({ businessId, filters: { ...filters, page: 1 }, page: 1, pageSize: 1 });
  return total;
}

export async function getPaymentDetailForBusiness({
  businessId,
  paymentId,
}: {
  businessId: string;
  paymentId: string;
}): Promise<PaymentDetailView | null> {
  "use cache";
  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInvoiceListCacheTags(businessId));
  const [row] = await db
    .select({
      id: payments.id,
      paymentNumber: payments.paymentNumber,
      invoiceId: payments.invoiceId,
      invoiceNumber: invoices.invoiceNumber,
      invoiceTitle: invoices.title,
      customerName: invoices.customerName,
      customerEmail: invoices.customerEmail,
      currency: invoices.currency,
      invoiceTotalInCents: invoices.totalInCents,
      invoiceStatus: invoices.status,
      invoiceDueDate: invoices.dueDate,
      amountInCents: payments.amountInCents,
      paymentDate: payments.paymentDate,
      method: payments.method,
      reference: payments.reference,
      notes: payments.notes,
      source: payments.source,
      createdAt: payments.createdAt,
      voidedAt: payments.voidedAt,
      voidReason: payments.voidReason,
      recordedByName: user.name,
    })
    .from(payments)
    .innerJoin(invoices, and(eq(invoices.id, payments.invoiceId), eq(invoices.businessId, businessId)))
    .leftJoin(user, eq(payments.createdBy, user.id))
    .where(and(eq(payments.id, paymentId), eq(payments.businessId, businessId)))
    .limit(1);
  if (!row) return null;
  const [paid] = await db
    .select({ total: sql<number>`coalesce(sum(${payments.amountInCents}), 0)` })
    .from(payments)
    .where(and(eq(payments.invoiceId, row.invoiceId), eq(payments.businessId, businessId), isNull(payments.voidedAt)));
  const state = calculateInvoicePaymentState({
    totalInCents: row.invoiceTotalInCents,
    paidInCents: Number(paid?.total ?? 0),
    dueDate: row.invoiceDueDate,
    lifecycleStatus: row.invoiceStatus,
  });
  const { invoiceDueDate: _due, ...rest } = row;
  return {
    ...rest,
    createdByName: row.recordedByName,
    invoicePaidInCents: state.paidInCents,
    invoiceBalanceInCents: state.balanceInCents,
    invoiceStatus: state.status,
  };
}
