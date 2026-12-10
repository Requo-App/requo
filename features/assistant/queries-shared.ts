/** Assistant query visibility baselines: archived/deleted records are always excluded. */
/**
 * Assistant Queries
 *
 * Database query functions for assistant tools.
 * All queries are business-scoped.
 */

import { sql } from "drizzle-orm";
import { inquiries, quotes } from "@/lib/db/schema";

export function visibleInquiryConditions() {
  return [
    sql`${inquiries.deletedAt} is null`,
    sql`${inquiries.archivedAt} is null`,
    sql`${inquiries.status} != 'archived'`,
  ];
}

export function visibleQuoteConditions() {
  return [
    sql`${quotes.deletedAt} is null`,
    sql`${quotes.archivedAt} is null`,
  ];
}
