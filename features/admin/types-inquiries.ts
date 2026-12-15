/** Admin inquiry row/detail types. */
/**
 * Admin console domain types.
 *
 * Row shapes and detail shapes for the admin read queries. Keeps the
 * type surface colocated with the feature so `features/admin/queries.ts`,
 * `features/admin/components/**`, and `features/admin/mutations.ts` can
 * share them without reaching into schemas.
 */

import type { InquiryRecordState, InquiryStatus } from "@/features/inquiries/types";
import type { QuoteStatus } from "@/features/quotes/types";
import type { PlanTier } from "@/lib/plans/plans";

/** Minimal row shape rendered by `AdminUsersTable`. */

/* ── Product (inquiries) ─────────────────────────────────────────────────── */

/** Minimal row shape rendered by the admin inquiries table. */
export type AdminInquiryRow = {
  id: string;
  subject: string | null;
  customerName: string;
  customerEmail: string | null;
  status: InquiryStatus;
  /** Active or archived. Archiving writes `archivedAt`, not the status. */
  recordState: InquiryRecordState;
  submittedAt: Date;
  businessId: string;
  businessName: string;
};

export type AdminInquiryMessage = {
  id: string;
  role: string;
  content: string;
  status: string;
  createdAt: Date;
};

export type AdminInquiryNote = {
  id: string;
  body: string;
  authorName: string | null;
  authorEmail: string | null;
  createdAt: Date;
};

export type AdminInquiryAttachment = {
  id: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  createdAt: Date;
};

export type AdminInquiryLinkedQuote = {
  id: string;
  quoteNumber: string;
  status: QuoteStatus;
  totalInCents: number;
  currency: string;
  sentAt: Date | null;
};

/**
 * Full payload rendered by the admin inquiry detail view.
 *
 * Attachments are metadata only — `storagePath` is deliberately excluded
 * because private asset access stays server-side and scoped to the
 * business.
 */
export type AdminInquiryDetail = {
  id: string;
  businessId: string;
  subject: string | null;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  serviceCategory: string | null;
  requestedDeadline: string | null;
  budgetText: string | null;
  details: string;
  source: string | null;
  quoteRequested: boolean;
  status: InquiryStatus;
  submittedAt: Date;
  lastRespondedAt: Date | null;
  archivedAt: Date | null;
  deletedAt: Date | null;
  qualificationScore: number | null;
  qualificationTemperature: string | null;
  aiAssisted: boolean;
  escalated: boolean;
  business: {
    id: string;
    name: string;
    slug: string;
    plan: PlanTier;
  };
  owner: {
    userId: string;
    name: string;
    email: string;
  };
  messages: AdminInquiryMessage[];
  notes: AdminInquiryNote[];
  attachments: AdminInquiryAttachment[];
  linkedQuotes: AdminInquiryLinkedQuote[];
};

/**
 * Cheap core of the inquiry detail: the inquiry row with its business and
 * owner. Paints the header, request, and sidebar metadata while the feeds
 * (messages, notes, attachments, linked quotes) stream separately.
 */
export type AdminInquiryDetailCore = Omit<
  AdminInquiryDetail,
  "messages" | "notes" | "attachments" | "linkedQuotes"
>;

