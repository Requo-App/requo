/**
 * Admin invoice queries: invoice list/search and detail surfaces (items, payments).
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import {
  adminInvoicesListFiltersSchema,
  type AdminInvoicesListFilters,
} from "@/features/admin/schemas";
import type {
  AdminInvoiceDetailCore,
  AdminInvoiceItem,
  AdminInvoicePayment,
  AdminInvoiceRow,
  AdminPaginatedResult,
} from "@/features/admin/types";
import { type QuoteStatus } from "@/features/quotes/types";
import { calculateInvoicePaymentState } from "@/features/invoices/utils";
import { getEffectiveInvoiceStatusSql, paidAmountSql } from "@/features/invoices/queries";
import { getTodayUtcDateString } from "@/features/quotes/utils";
import type {
  InvoiceStatus,
  PaymentMethod,
} from "@/lib/db/schema/invoices";
import { db } from "@/lib/db/client";
import {
  businesses,
  invoiceLineItems,
  invoices,
  payments,
  quotes,
  user,
} from "@/lib/db/schema";

import { toOffset } from "./queries-shared";
import { likePattern } from "@/lib/sql-patterns";

/* ── Invoices ────────────────────────────────────────────────────────────── */

/** Non-voided payments summed per invoice (canonical definition in business queries). */
const adminInvoicePaidSql = paidAmountSql();

function buildInvoiceSearchCondition(search: string) {
  const pattern = likePattern(search);

  return or(
    ilike(invoices.invoiceNumber, pattern),
    ilike(invoices.title, pattern),
    ilike(invoices.customerName, pattern),
    ilike(invoices.customerEmail, pattern),
  );
}

async function listAdminInvoicesInner(
  filters: AdminInvoicesListFilters,
): Promise<AdminPaginatedResult<AdminInvoiceRow>> {
  const { page, pageSize, search, status } = filters;
  const offset = toOffset(page, pageSize);

  const conditions = [isNull(invoices.deletedAt)];

  if (search) {
    const searchCondition = buildInvoiceSearchCondition(search);

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  if (status) {
    // Match the effective status (payments + due date applied), not the
    // stored row — the same expression the business invoice list uses.
    conditions.push(sql`${getEffectiveInvoiceStatusSql(getTodayUtcDateString())} = ${status}::invoice_status`);
  }

  const where = and(...conditions);

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        title: invoices.title,
        customerName: invoices.customerName,
        customerEmail: invoices.customerEmail,
        storedStatus: invoices.status,
        totalInCents: invoices.totalInCents,
        currency: invoices.currency,
        dueDate: invoices.dueDate,
        sentAt: invoices.sentAt,
        createdAt: invoices.createdAt,
        paidInCents: adminInvoicePaidSql,
        businessId: invoices.businessId,
        businessName: businesses.name,
      })
      .from(invoices)
      .innerJoin(businesses, eq(businesses.id, invoices.businessId))
      .where(where)
      .orderBy(desc(invoices.createdAt), desc(invoices.id))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(invoices).where(where),
  ]);

  return {
    items: rows.map((row): AdminInvoiceRow => {
      const state = calculateInvoicePaymentState({
        totalInCents: row.totalInCents,
        paidInCents: Number(row.paidInCents ?? 0),
        dueDate: row.dueDate,
        lifecycleStatus: row.storedStatus as InvoiceStatus,
      });

      return {
        id: row.id,
        invoiceNumber: row.invoiceNumber,
        title: row.title,
        customerName: row.customerName,
        customerEmail: row.customerEmail,
        status: state.status,
        totalInCents: row.totalInCents,
        balanceInCents: state.balanceInCents,
        currency: row.currency,
        dueDate: row.dueDate,
        sentAt: row.sentAt,
        createdAt: row.createdAt,
        businessId: row.businessId,
        businessName: row.businessName,
      };
    }),
    total: Number(totalRows[0]?.count ?? 0),
  };
}

/**
 * Paginated cross-business invoice list for `/admin/invoices`.
 *
 * Soft-deleted rows are excluded. Search matches invoice number, title,
 * customer name, or customer email as a case-insensitive substring.
 * The status filter matches the effective status. Default ordering is
 * `createdAt` DESC.
 */
export const listAdminInvoices = cache(
  async (
    input: AdminInvoicesListFilters,
  ): Promise<AdminPaginatedResult<AdminInvoiceRow>> => {
    await requireAdminUser();

    const filters = adminInvoicesListFiltersSchema.parse(input);
    return listAdminInvoicesInner(filters);
  },
);

async function getAdminInvoiceDetailCoreInner(
  invoiceId: string,
): Promise<AdminInvoiceDetailCore | null> {
  const [row] = await db
    .select({
      id: invoices.id,
      businessId: invoices.businessId,
      quoteId: invoices.quoteId,
      invoiceNumber: invoices.invoiceNumber,
      title: invoices.title,
      customerName: invoices.customerName,
      customerEmail: invoices.customerEmail,
      customerContactMethod: invoices.customerContactMethod,
      customerContactHandle: invoices.customerContactHandle,
      storedStatus: invoices.status,
      currency: invoices.currency,
      notes: invoices.notes,
      paymentTerms: invoices.paymentTerms,
      subtotalInCents: invoices.subtotalInCents,
      discountInCents: invoices.discountInCents,
      taxInCents: invoices.taxInCents,
      totalInCents: invoices.totalInCents,
      issueDate: invoices.issueDate,
      dueDate: invoices.dueDate,
      sentAt: invoices.sentAt,
      voidedAt: invoices.voidedAt,
      voidReason: invoices.voidReason,
      deletedAt: invoices.deletedAt,
      createdAt: invoices.createdAt,
      updatedAt: invoices.updatedAt,
      businessName: businesses.name,
      businessSlug: businesses.slug,
      businessPlan: businesses.plan,
      ownerUserId: businesses.ownerUserId,
      ownerName: user.name,
      ownerEmail: user.email,
      quoteNumber: quotes.quoteNumber,
      quoteStatus: quotes.status,
      // Scalar sum keeps the core row cheap: the recorded-payment rows
      // stream separately, but the verdict needs a total now.
      paidInCents: adminInvoicePaidSql,
    })
    .from(invoices)
    .innerJoin(businesses, eq(businesses.id, invoices.businessId))
    .innerJoin(user, eq(user.id, businesses.ownerUserId))
    .leftJoin(quotes, eq(quotes.id, invoices.quoteId))
    .where(eq(invoices.id, invoiceId))
    .limit(1);

  if (!row) {
    return null;
  }

  const state = calculateInvoicePaymentState({
    totalInCents: row.totalInCents,
    paidInCents: Number(row.paidInCents ?? 0),
    dueDate: row.dueDate,
    lifecycleStatus: row.storedStatus as InvoiceStatus,
  });

  return {
    id: row.id,
    businessId: row.businessId,
    invoiceNumber: row.invoiceNumber,
    title: row.title,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    customerContactMethod: row.customerContactMethod,
    customerContactHandle: row.customerContactHandle,
    status: state.status,
    currency: row.currency,
    notes: row.notes,
    paymentTerms: row.paymentTerms,
    subtotalInCents: row.subtotalInCents,
    discountInCents: row.discountInCents,
    taxInCents: row.taxInCents,
    totalInCents: row.totalInCents,
    paidInCents: state.paidInCents,
    balanceInCents: state.balanceInCents,
    issueDate: row.issueDate,
    dueDate: row.dueDate,
    sentAt: row.sentAt,
    voidedAt: row.voidedAt,
    voidReason: row.voidReason,
    deletedAt: row.deletedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    business: {
      id: row.businessId,
      name: row.businessName,
      slug: row.businessSlug,
      plan: row.businessPlan,
    },
    owner: {
      userId: row.ownerUserId,
      name: row.ownerName,
      email: row.ownerEmail,
    },
    linkedQuote:
      row.quoteId && row.quoteNumber && row.quoteStatus
        ? {
            id: row.quoteId,
            quoteNumber: row.quoteNumber,
            status: row.quoteStatus as QuoteStatus,
          }
        : null,
  };
}

async function getAdminInvoiceItemsInner(
  invoiceId: string,
): Promise<AdminInvoiceItem[]> {
  const itemRows = await db
    .select({
      id: invoiceLineItems.id,
      description: invoiceLineItems.description,
      quantity: invoiceLineItems.quantity,
      unitPriceInCents: invoiceLineItems.unitPriceInCents,
      lineTotalInCents: invoiceLineItems.lineTotalInCents,
      position: invoiceLineItems.position,
    })
    .from(invoiceLineItems)
    .where(eq(invoiceLineItems.invoiceId, invoiceId))
    .orderBy(asc(invoiceLineItems.position), asc(invoiceLineItems.id));

  return itemRows.map((item) => ({
    id: item.id,
    description: item.description,
    quantity: item.quantity,
    unitPriceInCents: item.unitPriceInCents,
    lineTotalInCents: item.lineTotalInCents,
    position: item.position,
  }));
}

async function getAdminInvoicePaymentsInner(
  invoiceId: string,
): Promise<AdminInvoicePayment[]> {
  const paymentRows = await db
    .select({
      id: payments.id,
      amountInCents: payments.amountInCents,
      paymentDate: payments.paymentDate,
      method: payments.method,
      reference: payments.reference,
      notes: payments.notes,
      createdByName: user.name,
      voidedAt: payments.voidedAt,
      voidReason: payments.voidReason,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .leftJoin(user, eq(payments.createdBy, user.id))
    .where(eq(payments.invoiceId, invoiceId))
    .orderBy(desc(payments.paymentDate), desc(payments.createdAt));

  return paymentRows.map((payment) => ({
    id: payment.id,
    amountInCents: payment.amountInCents,
    paymentDate: payment.paymentDate,
    method: payment.method as PaymentMethod,
    reference: payment.reference,
    notes: payment.notes,
    createdByName: payment.createdByName,
    voidedAt: payment.voidedAt,
    voidReason: payment.voidReason,
    createdAt: payment.createdAt,
  }));
}

/**
 * Staged detail payloads for `/admin/invoices/[invoiceId]`.
 *
 * The core row (identity, amounts, paid/balance totals from a scalar
 * payments sum, linked quote) paints the header, payment verdict,
 * amounts, and sidebars first; the line items and the recorded-payments
 * feed each stream behind their own boundary.
 */
export const getAdminInvoiceDetailCore = cache(
  async (invoiceId: string): Promise<AdminInvoiceDetailCore | null> => {
    await requireAdminUser();

    return getAdminInvoiceDetailCoreInner(invoiceId);
  },
);

export const getAdminInvoiceItems = cache(
  async (invoiceId: string): Promise<AdminInvoiceItem[]> => {
    await requireAdminUser();

    return getAdminInvoiceItemsInner(invoiceId);
  },
);

export const getAdminInvoicePayments = cache(
  async (invoiceId: string): Promise<AdminInvoicePayment[]> => {
    await requireAdminUser();

    return getAdminInvoicePaymentsInner(invoiceId);
  },
);
