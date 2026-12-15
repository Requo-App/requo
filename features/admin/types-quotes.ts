/** Admin quote row/detail types. */
/**
 * Admin console domain types.
 *
 * Row shapes and detail shapes for the admin read queries. Keeps the
 * type surface colocated with the feature so `features/admin/queries.ts`,
 * `features/admin/components/**`, and `features/admin/mutations.ts` can
 * share them without reaching into schemas.
 */

import type { InquiryStatus } from "@/features/inquiries/types";
import type { QuoteRecordView, QuoteStatus } from "@/features/quotes/types";
import type { EmailOutboxStatus } from "@/lib/db/schema/email";
import type { PlanTier } from "@/lib/plans/plans";

/** Minimal row shape rendered by `AdminUsersTable`. */

/* ── Product (quotes) ────────────────────────────────────────────────────── */

/** Minimal row shape rendered by the admin quotes table. */
export type AdminQuoteRow = {
  id: string;
  quoteNumber: string;
  title: string;
  customerName: string;
  customerEmail: string | null;
  /** Effective status (validity date applied), not the stored row. */
  status: QuoteStatus;
  /** Archived or active — archiving writes `archivedAt`, never the status. */
  recordState: QuoteRecordView;
  totalInCents: number;
  currency: string;
  sentAt: Date | null;
  createdAt: Date;
  businessId: string;
  businessName: string;
};

export type AdminQuoteItem = {
  id: string;
  description: string;
  quantity: number;
  unitPriceInCents: number;
  lineTotalInCents: number;
  position: number;
};

export type AdminQuoteVersion = {
  id: string;
  version: number;
  title: string;
  totalInCents: number;
  currency: string;
  validUntil: string;
  createdAt: Date;
};

export type AdminQuoteRevisionRequest = {
  id: string;
  version: number;
  message: string | null;
  status: string;
  createdAt: Date;
  resolvedAt: Date | null;
};

export type AdminQuoteEmail = {
  id: string;
  subject: string;
  status: EmailOutboxStatus;
  provider: string | null;
  sentAt: Date | null;
  createdAt: Date;
  attempts: number;
};

/**
 * Full payload rendered by the admin quote detail view.
 *
 * `emails` are the `email_outbox` rows whose idempotency key ties them to
 * this quote (`quote:<id>:sent:*` + `auto-followup:<id>:attempt:*`). Together
 * with `sentAt` / `publicViewedAt` / `customerRespondedAt` they answer
 * whether the quote actually reached the customer — including the manual
 * link-share path, which sets `sentAt` without sending any email.
 */
export type AdminQuoteDetail = {
  id: string;
  businessId: string;
  inquiryId: string | null;
  quoteNumber: string;
  title: string;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  status: QuoteStatus;
  recordState: QuoteRecordView;
  currency: string;
  notes: string | null;
  terms: string | null;
  subtotalInCents: number;
  discountInCents: number;
  taxInCents: number;
  totalInCents: number;
  sentAt: Date | null;
  acceptedAt: Date | null;
  publicViewedAt: Date | null;
  customerRespondedAt: Date | null;
  customerResponseMessage: string | null;
  validUntil: string;
  version: number;
  autoFollowUp: {
    enabled: boolean;
    delayDays: number;
    maxAttempts: number;
    attempts: number;
    lastSentAt: Date | null;
    stoppedAt: Date | null;
  };
  createdAt: Date;
  updatedAt: Date;
  business: {
    id: string;
    name: string;
    slug: string;
    plan: PlanTier;
  };
  linkedInquiry: {
    id: string;
    subject: string | null;
    customerName: string;
    status: InquiryStatus;
  } | null;
  items: AdminQuoteItem[];
  versions: AdminQuoteVersion[];
  revisionRequests: AdminQuoteRevisionRequest[];
  emails: AdminQuoteEmail[];
};

/**
 * Cheap core of the quote detail: the quote row with its business and
 * linked inquiry. Paints the header, delivery summary, amounts, and
 * sidebars while items, versions, revision requests, and delivery emails
 * stream separately.
 */
export type AdminQuoteDetailCore = Omit<
  AdminQuoteDetail,
  "items" | "versions" | "revisionRequests" | "emails"
>;

