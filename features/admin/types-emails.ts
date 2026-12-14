/** Admin email quota/row/detail types. */
/**
 * Admin console domain types.
 *
 * Row shapes and detail shapes for the admin read queries. Keeps the
 * type surface colocated with the feature so `features/admin/queries.ts`,
 * `features/admin/components/**`, and `features/admin/mutations.ts` can
 * share them without reaching into schemas.
 */

import type { EmailOutboxStatus } from "@/lib/db/schema/email";

/** Minimal row shape rendered by `AdminUsersTable`. */

/* ── Operations (emails) ─────────────────────────────────────────────────── */

/** Live email quota for one provider (local + polled, fail-soft). */
export type AdminEmailQuota = {
  provider: "resend" | "mailtrap" | "brevo" | "smtp";
  label: string;
  configured: boolean;
  dailyUsed: number | null;
  dailyLimit: number | null;
  monthlyUsed: number | null;
  monthlyLimit: number | null;
  resetsAt: string | null;
  status: "ok" | "unavailable" | "error";
  message: string | null;
};

export type AdminEmailQuotas = {
  sentLast24h: number;
  sentLast7d: number;
  failedLast24h: number;
  quotas: AdminEmailQuota[];
};

/** Minimal row shape rendered by the admin emails table. */
export type AdminEmailRow = {
  id: string;
  subject: string;
  type: string;
  status: EmailOutboxStatus;
  provider: string | null;
  /** First recipient, or null when the `to` array is empty. */
  recipient: string | null;
  businessId: string | null;
  businessName: string | null;
  senderEmail: string | null;
  sentAt: Date | null;
  createdAt: Date;
};

export type AdminEmailAttempt = {
  id: string;
  provider: string;
  status: string;
  errorMessage: string | null;
  retryable: boolean;
  createdAt: Date;
};

/**
 * Full payload rendered by the admin email detail view.
 *
 * Privacy contract: `cc`/`bcc` are never selected. `html`/`textBody` are
 * only loaded when `type !== "auth"` — for auth emails both stay null and
 * `bodyRedacted` is true, so verification codes and magic links can never
 * reach the browser.
 */
export type AdminEmailDetail = {
  id: string;
  businessId: string | null;
  businessName: string | null;
  type: string;
  recipients: string[];
  subject: string;
  html: string | null;
  textBody: string | null;
  bodyRedacted: boolean;
  status: EmailOutboxStatus;
  provider: string | null;
  providerMessageId: string | null;
  attempts: number;
  lastError: string | null;
  idempotencyKey: string;
  sentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  timeline: AdminEmailAttempt[];
};

/**
 * Cheap core of the email detail: the outbox row with its business.
 * Paints the header, delivery state, recipients, and business sidebar
 * while the (potentially large) body and the attempts timeline stream
 * separately.
 */
export type AdminEmailDetailCore = Omit<
  AdminEmailDetail,
  "html" | "textBody" | "timeline"
>;

/** Body slice of the email detail, loaded by its own query. */
export type AdminEmailBody = Pick<
  AdminEmailDetail,
  "html" | "textBody" | "bodyRedacted"
>;

