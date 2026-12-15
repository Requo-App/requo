/** Overview receivables snapshot from invoice/payment aging. */
/**
 * Overview tab: attention items, receivables, usage meters, and the composed overview payload.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import { sql } from "drizzle-orm";

import { executeRows } from "@/lib/db/client";
import {
  invoices,
  payments,
} from "@/lib/db/schema";
import type {
  OverviewReceivables,
} from "@/features/analytics/types";

import { num, toIso, todayStartUtc } from "./queries-shared";

type ReceivablesSnapshot = OverviewReceivables;

export async function getReceivablesSnapshot(
  businessId: string,
): Promise<ReceivablesSnapshot> {
  const today = toIso(todayStartUtc());

  const [row] = await executeRows<{
    outstanding: string | number;
    outstanding_count: string | number;
    overdue: string | number;
    overdue_count: string | number;
  }>(sql`
    with balances as (
      select
        ${invoices.id} as id,
        ${invoices.totalInCents} as total_in_cents,
        ${invoices.dueDate} as due_date,
        coalesce((
          select sum(${payments.amountInCents})
          from ${payments}
          where ${payments.invoiceId} = ${invoices.id}
            and ${payments.businessId} = ${invoices.businessId}
            and ${payments.voidedAt} is null
        ), 0) as paid
      from ${invoices}
      where ${invoices.businessId} = ${businessId}
        and ${invoices.deletedAt} is null
        and ${invoices.status} not in ('draft', 'voided')
    )
    select
      coalesce(sum(total_in_cents - paid), 0)::bigint as outstanding,
      count(*)::int as outstanding_count,
      coalesce(sum(total_in_cents - paid) filter (where due_date < ${today}), 0)::bigint as overdue,
      count(*) filter (where due_date < ${today})::int as overdue_count
    from balances
    where paid < total_in_cents
  `);

  return {
    outstandingInCents: num(row?.outstanding),
    outstandingCount: num(row?.outstanding_count),
    overdueInCents: num(row?.overdue),
    overdueCount: num(row?.overdue_count),
  };
}
