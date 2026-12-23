/** Dashboard quote types: list filters/items, library, detail, send payload. */

import type {
  InquiryRecordState,
  InquiryStatus,
} from "@/features/inquiries/types";
import type {
  AiQuoteMissingInfoItem,
  AiQuoteReadiness,
} from "@/features/quote-drafting/types";

import type {
  QuoteLibraryEntryKind,
  QuoteRecordView,
  QuoteReminderKind,
  QuoteStatus,
  QuoteStatusFilterValue,
} from "./types-constants";

export type QuoteListFilters = {
  q?: string;
  view: QuoteRecordView;
  status: QuoteStatusFilterValue;
  sort: "newest" | "oldest";
  page: number;
};

export type QuoteListQueryFilters = Omit<QuoteListFilters, "page">;

export type DashboardQuoteListItem = {
  id: string;
  quoteNumber: string;
  title: string;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  totalInCents: number;
  currency: string;
  validUntil: string;
  status: QuoteStatus;
  archivedAt: Date | null;
  sentAt: Date | null;
  publicViewedAt: Date | null;
  customerRespondedAt: Date | null;
  pendingFollowUpCount: number;
  nextFollowUpDueAt: Date | null;
  reminders: QuoteReminderKind[];
};

export type DashboardQuoteItem = {
  id: string;
  description: string;
  quantity: number;
  unitPriceInCents: number;
  lineTotalInCents: number;
  position: number;
};

export type DashboardQuoteLibraryItem = {
  id: string;
  description: string;
  quantity: number;
  unitPriceInCents: number;
  position: number;
};

export type DashboardQuoteLibraryEntry = {
  id: string;
  currency: string;
  kind: QuoteLibraryEntryKind;
  name: string;
  description: string | null;
  /** Template-specific: display title for the quote when template is applied. */
  title: string | null;
  /** Template-specific: default quote notes. */
  notes: string | null;
  /** Template-specific: default quote terms. */
  terms: string | null;
  /** Template-specific: default validity period in days (1–365). */
  validityDays: number | null;
  itemCount: number;
  totalInCents: number;
  createdAt: Date;
  updatedAt: Date;
  items: DashboardQuoteLibraryItem[];
};

export type DashboardQuoteLibrarySummary = {
  entryCount: number;
  blockCount: number;
  packageCount: number;
};

export type DashboardQuoteActivity = {
  id: string;
  type: string;
  summary: string;
  createdAt: Date;
  actorName: string | null;
};

export type QuoteLinkedInquirySummary = {
  id: string;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  subject: string | null;
  requestedDeadline: string | null;
  status: InquiryStatus;
  recordState: InquiryRecordState;
  details: string;
  budgetText: string | null;
};

export type QuoteInquiryPrefill = {
  id: string;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  subject: string | null;
  status: InquiryStatus;
  recordState: InquiryRecordState;
  details: string;
  requestedDeadline: string | null;
  budgetText: string | null;
};

export type DashboardQuoteDetail = {
  id: string;
  businessId: string;
  inquiryId: string | null;
  quoteNumber: string;
  publicToken: string | null;
  title: string;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  currency: string;
  notes: string | null;
  terms: string | null;
  subtotalInCents: number;
  discountInCents: number;
  taxInCents: number;
  taxLabel: string | null;
  totalInCents: number;
  validUntil: string;
  version: number;
  status: QuoteStatus;
  archivedAt: Date | null;
  voidedAt: Date | null;
  sentAt: Date | null;
  acceptedAt: Date | null;
  publicViewedAt: Date | null;
  customerRespondedAt: Date | null;
  customerResponseMessage: string | null;
  autoFollowUpEnabled: boolean;
  autoFollowUpDelayDays: number;
  autoFollowUpMaxAttempts: number;
  autoFollowUpAttempts: number;
  autoFollowUpLastSentAt: Date | null;
  autoFollowUpStoppedAt: Date | null;
  completedAt: Date | null;
  canceledAt: Date | null;
  cancellationReason: string | null;
  cancellationNote: string | null;
  createdAt: Date;
  updatedAt: Date;
  items: DashboardQuoteItem[];
  activities: DashboardQuoteActivity[];
  linkedInquiry: QuoteLinkedInquirySummary | null;
  reminders: QuoteReminderKind[];
  /** Server-computed AI readiness. `needs_confirmation` gates sending. */
  aiReadiness: AiQuoteReadiness | null;
  /** Set when the owner explicitly acknowledged suggested/unconfirmed pricing. */
  aiAcknowledgedAt: Date | null;
};

/**
 * Cheap core of the quote detail: the quote row, its linked inquiry, and the
 * derived reminders. Paints the header, workflow steps, and sidebars while
 * line items and the activity log stream separately.
 */
export type DashboardQuoteDetailCore = Omit<
  DashboardQuoteDetail,
  "items" | "activities"
>;

export type QuoteSendPayload = {
  id: string;
  inquiryId: string | null;
  quoteNumber: string;
  publicToken: string | null;
  title: string;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  currency: string;
  notes: string | null;
  terms: string | null;
  subtotalInCents: number;
  discountInCents: number;
  taxInCents: number;
  taxLabel: string | null;
  totalInCents: number;
  validUntil: string;
  version: number;
  status: QuoteStatus;
  updatedAt: Date;
  items: DashboardQuoteItem[];
  /** Server-computed AI readiness. `needs_confirmation` gates sending. */
  aiReadiness: AiQuoteReadiness | null;
  /** Set when the owner explicitly acknowledged suggested/unconfirmed pricing. */
  aiAcknowledgedAt: Date | null;
  /** Missing-info questions surfaced by the last AI draft. Informational. */
  aiMissingInfo: AiQuoteMissingInfoItem[] | null;
};

