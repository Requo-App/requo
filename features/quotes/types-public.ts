/** Public quote types: shared view, payment schedule, acceptance/revision payloads. */

import type { PlanTier } from "@/lib/plans/plans";

import type { DashboardQuoteItem } from "./types-dashboard";
import type { QuoteStatus } from "./types-constants";

export type PublicQuoteView = {
  id: string;
  businessId: string;
  token: string;
  quoteNumber: string;
  title: string;
  businessName: string;
  businessSlug: string;
  businessPlan: PlanTier;
  businessShortDescription: string | null;
  businessContactEmail: string | null;
  businessLogoStoragePath: string | null;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  currency: string;
  notes: string | null;
  terms: string | null;
  validUntil: string;
  version: number;
  status: QuoteStatus;
  subtotalInCents: number;
  discountInCents: number;
  taxInCents: number;
  taxLabel: string | null;
  totalInCents: number;
  sentAt: Date | null;
  acceptedAt: Date | null;
  publicViewedAt: Date | null;
  customerRespondedAt: Date | null;
  customerResponseMessage: string | null;
  items: DashboardQuoteItem[];
  scopeBlocks: Array<{
    kind: import("@/lib/db/schema/scope-blocks").ScopeBlockKind;
    content: Record<string, unknown>;
  }>;
  /**
   * The schedule a customer acceptance would freeze. Rendered by the
   * `payment_schedule` scope block on every customer-facing surface.
   */
  paymentSchedule: PublicQuotePaymentSchedule | null;
  acceptance?: QuoteAcceptanceView | null;
};

export type PublicQuotePaymentScheduleItem = {
  id: string;
  label: string;
  category: import("@/lib/db/schema/payment-schedules").PaymentScheduleItemCategory;
  amountCents: number;
  dueDate: string | null;
  dueCondition: string | null;
};

export type PublicQuotePaymentSchedule = {
  version: number;
  items: PublicQuotePaymentScheduleItem[];
};

/**
 * The slice of the public quote the interactive column needs.
 *
 * The full `PublicQuoteView` carries internal entity ids, the business plan
 * tier and the acceptance record's audit fields. Passing it to a client
 * component serialises all of it into the page payload, so the client
 * receives only what it renders.
 */
export type PublicQuoteInteractiveQuote = {
  quoteNumber: string;
  businessName: string;
  businessContactEmail: string | null;
  customerName: string;
  status: QuoteStatus;
  version: number;
  validUntil: string;
  customerRespondedAt: Date | null;
  customerResponseMessage: string | null;
  acceptance: {
    signerName: string | null;
    quoteVersion: number;
    acceptedAt: Date | null;
  } | null;
};

export type PublicQuoteResponseFieldErrors = Partial<
  Record<"response" | "message" | "signerName" | "confirmed" | "expectedVersion", string[] | undefined>
>;

export type PublicQuoteResolvedSnapshot = {
  status: QuoteStatus;
  customerRespondedAt: string;
  customerResponseMessage: string | null;
  signerName?: string | null;
  acceptedAt?: string | null;
  version?: number;
};

export type QuoteAcceptanceView = {
  id: string;
  quoteVersion: number;
  signerName: string;
  signerEmail: string | null;
  acceptanceMethod: string;
  acceptanceText: string;
  acceptanceTextVersion: number;
  snapshotHash: string;
  acceptedAt: Date;
};

export type PublicQuoteResponseActionState = {
  error?: string;
  success?: string;
  fieldErrors?: PublicQuoteResponseFieldErrors;
  /** Set after a successful accept/decline so the customer view can update immediately. */
  resolvedQuote?: PublicQuoteResolvedSnapshot;
};

export type QuoteRevisionItemComment = {
  itemId: string;
  itemDescription: string;
  comment: string;
};

export type QuoteRevisionRequest = {
  id: string;
  quoteId: string;
  version: number;
  message: string | null;
  itemComments: QuoteRevisionItemComment[];
  status: "pending" | "resolved";
  createdAt: Date;
  resolvedAt: Date | null;
};

export type PublicQuoteRevisionRequestActionState = {
  error?: string;
  success?: string;
  fieldErrors?: Partial<Record<"message" | "itemComments", string[] | undefined>>;
};

