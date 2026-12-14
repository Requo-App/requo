/** Invoice SQL helpers: qualified column refs, paid-amount subquery, effective status expression. */
import "server-only";

import { sql } from "drizzle-orm";
import { getTableConfig, type AnyPgColumn } from "drizzle-orm/pg-core";

import { invoices, payments } from "@/lib/db/schema";
import type { InvoiceStatus } from "@/lib/db/schema/invoices";

/**
 * Fully-qualified `"table"."column"` reference for use inside raw `sql`
 * fragments. Drizzle inlines columns unqualified there, which silently
 * rebinds correlated references to the inner table (e.g. `"id"` becomes
 * `payments.id` instead of `invoices.id`, zeroing every invoice balance).
 */
export function qualified(column: AnyPgColumn) {
  const table = getTableConfig(column.table);
  const tableName = table.schema ? `"${table.schema}"."${table.name}"` : `"${table.name}"`;
  return sql.raw(`${tableName}."${column.name}"`);
}

/** Sum of non-voided payments for one invoice (same business). Single definition — admin reuses it. */
export const paidAmountSql = (invoiceIdColumn: AnyPgColumn = invoices.id) => sql<number>`coalesce((select sum(${qualified(payments.amountInCents)}) from ${payments} where ${qualified(payments.invoiceId)} = ${qualified(invoiceIdColumn)} and ${qualified(payments.businessId)} = ${qualified(invoices.businessId)} and ${qualified(payments.voidedAt)} is null), 0)`;

/**
 * Canonical effective status — mirrors `calculateInvoicePaymentState`.
 * UTC `today` (YYYY-MM-DD) must be passed explicitly; never use `current_date`.
 */
export function getEffectiveInvoiceStatusSql(today: string) {
  const paid = paidAmountSql();
  return sql<InvoiceStatus>`case
  when ${invoices.status} = 'draft' then 'draft'::invoice_status
  when ${invoices.status} = 'voided' then 'voided'::invoice_status
  when ${paid} >= ${invoices.totalInCents} then 'paid'::invoice_status
  when ${invoices.dueDate} < ${today}::date then 'overdue'::invoice_status
  when ${paid} > 0 then 'partially_paid'::invoice_status
  else 'unpaid'::invoice_status
end`;
}
