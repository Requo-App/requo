/** Invoice list queries: cached list page, export rows, notable count. */
import "server-only";

import { and, asc, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { db } from "@/lib/db/client";
import { invoices } from "@/lib/db/schema";
import type { InvoiceListFilters, InvoiceListItem } from "@/features/invoices/types";
import type { InvoiceStatus } from "@/lib/db/schema/invoices";
import { calculateInvoicePaymentState } from "@/features/invoices/utils";
import { getTodayUtcDateString } from "@/features/quotes/utils";
import { getEffectiveInvoiceStatusSql, paidAmountSql } from "./queries-sql";
import { getBusinessInvoiceListCacheTags, hotBusinessCacheLife } from "@/lib/cache/business-tags";
function mapListRow(row: { id: string; invoiceNumber: string; title: string; customerName: string; customerEmail: string | null; currency: string; issueDate: string; dueDate: string; totalInCents: number; paidInCents: number; status: InvoiceStatus }, today: string): InvoiceListItem {
  const state = calculateInvoicePaymentState({ totalInCents: row.totalInCents, paidInCents: row.paidInCents, dueDate: row.dueDate, lifecycleStatus: row.status, today });
  return { ...row, ...state };
}

export async function getInvoiceListForBusiness({ businessId, filters, page = 1, pageSize = 20 }: { businessId: string; filters: InvoiceListFilters; page?: number; pageSize?: number }) {
  return getCachedInvoiceList({ businessId, filters, page, pageSize, today: getTodayUtcDateString() });
}

export async function getInvoiceListPageForBusiness({ businessId, filters, page = 1, pageSize = 20 }: { businessId: string; filters: Omit<InvoiceListFilters, "page">; page?: number; pageSize?: number }) {
  return getInvoiceListForBusiness({ businessId, filters: { ...filters, page }, page, pageSize });
}

export async function getInvoiceListCountForBusiness({ businessId, filters }: { businessId: string; filters: Omit<InvoiceListFilters, "page"> }) {
  return getInvoiceCountForBusiness({ businessId, filters: { ...filters, page: 1 } });
}

function buildInvoiceListConditions(businessId: string, filters: InvoiceListFilters, today: string) {
  const conditions = [eq(invoices.businessId, businessId), isNull(invoices.deletedAt)];
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(or(ilike(invoices.invoiceNumber, pattern), ilike(invoices.title, pattern), ilike(invoices.customerName, pattern), ilike(invoices.customerEmail, pattern))!);
  }
  if (filters.status !== "all") {
    conditions.push(sql`${getEffectiveInvoiceStatusSql(today)} = ${filters.status}::invoice_status`);
  }
  return conditions;
}

async function getCachedInvoiceList({ businessId, filters, page, pageSize, today }: { businessId: string; filters: InvoiceListFilters; page: number; pageSize: number; today: string }) {
  "use cache";
  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInvoiceListCacheTags(businessId));
  const paid = paidAmountSql();
  const conditions = buildInvoiceListConditions(businessId, filters, today);
  const orderBy = filters.sort === "oldest" ? asc(invoices.createdAt) : desc(invoices.createdAt);
  const rows = await db.select({
    id: invoices.id,
    invoiceNumber: invoices.invoiceNumber,
    title: invoices.title,
    customerName: invoices.customerName,
    customerEmail: invoices.customerEmail,
    currency: invoices.currency,
    issueDate: invoices.issueDate,
    dueDate: invoices.dueDate,
    totalInCents: invoices.totalInCents,
    paidInCents: paid,
    status: invoices.status,
  }).from(invoices).where(and(...conditions)).orderBy(orderBy).limit(pageSize).offset(Math.max(0, (page - 1) * pageSize));
  return rows.map((row) => mapListRow({ ...row, paidInCents: Number(row.paidInCents ?? 0) }, today));
}

export type InvoiceExportRow = {
  invoiceNumber: string;
  title: string;
  customerName: string;
  customerEmail: string | null;
  status: InvoiceStatus;
  quoteId: string | null;
  issueDate: string;
  dueDate: string;
  totalInCents: number;
  paidInCents: number;
  balanceInCents: number;
  currency: string;
  sentAt: Date | null;
  createdAt: Date;
};

export async function getInvoiceExportRowsForBusiness({
  businessId,
  filters,
}: {
  businessId: string;
  filters: InvoiceListFilters;
}): Promise<InvoiceExportRow[]> {
  const today = getTodayUtcDateString();
  const paid = paidAmountSql();
  const conditions = buildInvoiceListConditions(businessId, filters, today);
  const orderBy = filters.sort === "oldest" ? asc(invoices.createdAt) : desc(invoices.createdAt);
  const rows = await db
    .select({
      invoiceNumber: invoices.invoiceNumber,
      title: invoices.title,
      customerName: invoices.customerName,
      customerEmail: invoices.customerEmail,
      status: invoices.status,
      quoteId: invoices.quoteId,
      issueDate: invoices.issueDate,
      dueDate: invoices.dueDate,
      totalInCents: invoices.totalInCents,
      paidInCents: paid,
      currency: invoices.currency,
      sentAt: invoices.sentAt,
      createdAt: invoices.createdAt,
    })
    .from(invoices)
    .where(and(...conditions))
    .orderBy(orderBy)
    .limit(5000);
  return rows.map((row) => {
    const state = calculateInvoicePaymentState({
      totalInCents: row.totalInCents,
      paidInCents: Number(row.paidInCents ?? 0),
      dueDate: row.dueDate,
      lifecycleStatus: row.status,
      today,
    });
    return { ...row, paidInCents: state.paidInCents, balanceInCents: state.balanceInCents, status: state.status };
  });
}

export async function getInvoiceCountForBusiness({ businessId, filters }: { businessId: string; filters: InvoiceListFilters }) {
  "use cache";
  cacheLife(hotBusinessCacheLife);
  cacheTag(...getBusinessInvoiceListCacheTags(businessId));
  const today = getTodayUtcDateString();
  const conditions = buildInvoiceListConditions(businessId, filters, today);
  const [row] = await db.select({ value: sql<number>`count(*)` }).from(invoices).where(and(...conditions));
  return Number(row?.value ?? 0);
}

/* -------------------------------------------------------------------------- */
/*  Payments — operational list, detail, receipt, activity                     */
/* -------------------------------------------------------------------------- */
