/** Admin invoice row/detail types. */
/**
 * Admin console domain types.
 *
 * Row shapes and detail shapes for the admin read queries. Keeps the
 * type surface colocated with the feature so `features/admin/queries.ts`,
 * `features/admin/components/**`, and `features/admin/mutations.ts` can
 * share them without reaching into schemas.
 */

import type { QuoteStatus } from "@/features/quotes/types";
import type {
  InvoiceStatus,
  PaymentMethod,
} from "@/features/invoices/types";
import type { PlanTier } from "@/lib/plans/plans";

/** Minimal row shape rendered by `AdminUsersTable`. */

/* ── Product (invoices) ────────────────────────────────────────────────── */

/** Minimal row shape rendered by the admin invoices table. */
export type AdminInvoiceRow = {
  id: string;
  invoiceNumber: string;
  title: string;
  customerName: string;
  customerEmail: string | null;
  /** Effective status (payments + due date applied), not the stored row. */
  status: InvoiceStatus;
  totalInCents: number;
  balanceInCents: number;
  currency: string;
  dueDate: string;
  sentAt: Date | null;
  createdAt: Date;
  businessId: string;
  businessName: string;
};

export type AdminInvoiceItem = {
  id: string;
  description: string;
  quantity: number;
  unitPriceInCents: number;
  lineTotalInCents: number;
  position: number;
};

export type AdminInvoicePayment = {
  id: string;
  amountInCents: number;
  paymentDate: string;
  method: PaymentMethod;
  reference: string | null;
  notes: string | null;
  createdByName: string | null;
  voidedAt: Date | null;
  voidReason: string | null;
  createdAt: Date;
};

export type AdminInvoiceLinkedQuote = {
  id: string;
  quoteNumber: string;
  status: QuoteStatus;
};

/**
 * Full payload rendered by the admin invoice detail view.
 *
 * Read-only and manual-payments only: there is no provider, checkout,
 * or delivery state — just amounts, line items, and recorded payments.
 */
export type AdminInvoiceDetail = {
  id: string;
  businessId: string;
  invoiceNumber: string;
  title: string;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  /** Effective status (payments + due date applied), not the stored row. */
  status: InvoiceStatus;
  currency: string;
  notes: string | null;
  paymentTerms: string | null;
  subtotalInCents: number;
  discountInCents: number;
  taxInCents: number;
  totalInCents: number;
  paidInCents: number;
  balanceInCents: number;
  issueDate: string;
  dueDate: string;
  sentAt: Date | null;
  voidedAt: Date | null;
  voidReason: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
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
  linkedQuote: AdminInvoiceLinkedQuote | null;
  items: AdminInvoiceItem[];
  payments: AdminInvoicePayment[];
};

/**
 * Cheap core of the invoice detail: the invoice row with its business,
 * owner, and linked quote, plus the paid/balance totals derived from a
 * scalar payments sum. Paints the header, payment verdict, amounts, and
 * sidebars while line items and the recorded-payments feed stream
 * separately.
 */
export type AdminInvoiceDetailCore = Omit<
  AdminInvoiceDetail,
  "items" | "payments"
>;

