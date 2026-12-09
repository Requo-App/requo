/**
 * Inquiry CSV export rows with the 10k materialization bound and UTC
 * date-boundary parsing.
 */
import "server-only";

import {
  and,
  asc,
  desc,
  eq,
  gte,
  lte,
} from "drizzle-orm";

import type {
  InquiryRecordState,
} from "@/features/inquiries/types";

import {
  getEffectiveInquiryStatus as effectiveInquiryStatus,
  getInquiryRecordState as inquiryRecordState,
} from "@/features/inquiries/status-sql";

export const getEffectiveInquiryStatus = effectiveInquiryStatus;
export const getInquiryRecordState = inquiryRecordState;
import { isValidDateInput } from "@/lib/zod-helpers";
import { db } from "@/lib/db/client";
import {
  inquiries,
  services,
  } from "@/lib/db/schema";

import {
  getInquiryListConditions,
  type GetInquiryListForBusinessInput,
} from "./queries-list";
/**
 * Upper bound on rows materialized by a single CSV export.
 *
 * The export builds the whole CSV in memory, so an unbounded result set is
 * a memory risk on a single request.
 */
export const inquiryExportRowLimit = 10_000;

/**
 * Builds a UTC date boundary from a `YYYY-MM-DD` filter value.
 *
 * Returns null for a missing or impossible date (`2024-13-45` matches the
 * shape but is not a real date) so a bad filter cannot produce an
 * Invalid Date that later throws while serializing.
 */
function parseExportBoundary(value: string | undefined, edge: "start" | "end") {
  if (!value || !isValidDateInput(value)) {
    return null;
  }

  return new Date(
    edge === "start"
      ? `${value}T00:00:00.000Z`
      : `${value}T23:59:59.999Z`,
  );
}

type InquiryExportRow = {
  id: string;
  serviceName: string | null;
  serviceSlug: string | null;
  source: string | null;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  requestedDeadline: string | null;
  budgetText: string | null;
  subject: string | null;
  details: string;
  status: string;
  recordState: InquiryRecordState;
  archivedAt: Date | null;
  submittedAt: Date;
};

export async function getInquiryExportRowsForBusiness({
  businessId,
  filters,
  from,
  to,
}: GetInquiryListForBusinessInput & {
  from?: string;
  to?: string;
}): Promise<InquiryExportRow[]> {
  const conditions = getInquiryListConditions({
    businessId,
    filters,
  });
  const fromDate = parseExportBoundary(from, "start");
  const toDate = parseExportBoundary(to, "end");

  if (fromDate) {
    conditions.push(gte(inquiries.submittedAt, fromDate));
  }

  if (toDate) {
    conditions.push(lte(inquiries.submittedAt, toDate));
  }

  const submittedAtSort = filters.sort === "oldest" ? asc : desc;
  const createdAtSort = filters.sort === "oldest" ? asc : desc;

  return db
    .select({
      id: inquiries.id,
      serviceName: services.name,
      serviceSlug: services.slug,
      source: inquiries.source,
      customerName: inquiries.customerName,
      customerEmail: inquiries.customerEmail,
      customerContactMethod: inquiries.customerContactMethod,
      customerContactHandle: inquiries.customerContactHandle,
      requestedDeadline: inquiries.requestedDeadline,
      budgetText: inquiries.budgetText,
      subject: inquiries.subject,
      details: inquiries.details,
      status: getEffectiveInquiryStatus,
      recordState: getInquiryRecordState,
      archivedAt: inquiries.archivedAt,
      submittedAt: inquiries.submittedAt,
    })
    .from(inquiries)
    .leftJoin(
      services,
      eq(inquiries.serviceId, services.id),
    )
    .where(and(...conditions))
    .orderBy(submittedAtSort(inquiries.submittedAt), createdAtSort(inquiries.createdAt))
    // The export materializes every row in memory and joins it into a
    // single CSV string. Cap the result so a large business cannot turn
    // one request into a multi-hundred-megabyte allocation. One extra row
    // lets the caller tell "exactly at the cap" from "truncated".
    .limit(inquiryExportRowLimit + 1);
}

