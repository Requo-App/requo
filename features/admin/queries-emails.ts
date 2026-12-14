/**
 * Admin email queries: provider quotas, email list/search, and detail surfaces (body, timeline).
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { cache } from "react";

import { requireAdminUser } from "@/features/admin/access";
import {
  adminEmailsListFiltersSchema,
  type AdminEmailsListFilters,
} from "@/features/admin/schemas";
import type {
  AdminEmailAttempt,
  AdminEmailBody,
  AdminEmailDetailCore,
  AdminEmailQuota,
  AdminEmailQuotas,
  AdminEmailRow,
  AdminPaginatedResult,
} from "@/features/admin/types";
import { db } from "@/lib/db/client";
import {
  businesses,
  emailAttempts,
  emailOutbox,
  user,
  type EmailOutboxStatus,
} from "@/lib/db/schema";

import { toOffset } from "./queries-shared";
import { likePattern } from "@/lib/sql-patterns";

/* ── Emails ─────────────────────────────────────────────────────────────── */

/**
 * Local send volumes plus live provider quotas for `/admin/emails`.
 *
 * Local counts are fresh DB aggregates over `email_outbox`. Live quotas
 * come from `getEmailProviderQuotas()` (5-minute cache, fail-soft per
 * provider). Never cached here and never part of the list payload —
 * call it from its own Suspense boundary like AI capacity.
 */
export async function getAdminEmailQuotas(): Promise<AdminEmailQuotas> {
  await requireAdminUser();

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const { getEmailProviderQuotas } = await import("@/lib/email/provider-quotas");

  const [sent24hRows, sent7dRows, failed24hRows, live] = await Promise.all([
    db.select({ count: count() }).from(emailOutbox).where(and(eq(emailOutbox.status, "sent"), gte(emailOutbox.createdAt, since24h))),
    db.select({ count: count() }).from(emailOutbox).where(and(eq(emailOutbox.status, "sent"), gte(emailOutbox.createdAt, since7d))),
    db.select({ count: count() }).from(emailOutbox).where(and(eq(emailOutbox.status, "failed"), gte(emailOutbox.createdAt, since24h))),
    getEmailProviderQuotas(),
  ]);

  const quotas: AdminEmailQuota[] = live.map((q) => ({ ...q }));

  return {
    sentLast24h: Number(sent24hRows[0]?.count ?? 0),
    sentLast7d: Number(sent7dRows[0]?.count ?? 0),
    failedLast24h: Number(failed24hRows[0]?.count ?? 0),
    quotas,
  };
}

function buildEmailSearchCondition(search: string) {
  const pattern = likePattern(search);

  return or(
    ilike(emailOutbox.subject, pattern),
    // `to` is a jsonb array — cast to text for the substring match.
    sql`(${emailOutbox.to}::text ILIKE ${pattern})`,
    ilike(emailOutbox.idempotencyKey, pattern),
  );
}

async function listAdminEmailsInner(
  filters: AdminEmailsListFilters,
): Promise<AdminPaginatedResult<AdminEmailRow>> {
  const { page, pageSize, search, status, emailType, provider } = filters;
  const offset = toOffset(page, pageSize);

  const conditions: SQL[] = [];

  if (search) {
    const searchCondition = buildEmailSearchCondition(search);

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  if (status) {
    conditions.push(eq(emailOutbox.status, status));
  }

  if (emailType) {
    conditions.push(eq(emailOutbox.type, emailType));
  }

  if (provider) {
    conditions.push(eq(emailOutbox.provider, provider));
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: emailOutbox.id,
        subject: emailOutbox.subject,
        type: emailOutbox.type,
        status: emailOutbox.status,
        provider: emailOutbox.provider,
        recipients: emailOutbox.to,
        businessId: emailOutbox.businessId,
        businessName: businesses.name,
        senderEmail: user.email,
        sentAt: emailOutbox.sentAt,
        createdAt: emailOutbox.createdAt,
      })
      .from(emailOutbox)
      .leftJoin(businesses, eq(businesses.id, emailOutbox.businessId))
      .leftJoin(user, eq(user.id, emailOutbox.userId))
      .where(where)
      .orderBy(desc(emailOutbox.createdAt), desc(emailOutbox.id))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(emailOutbox).where(where),
  ]);

  return {
    items: rows.map(
      (row): AdminEmailRow => ({
        id: row.id,
        subject: row.subject,
        type: row.type,
        status: row.status as EmailOutboxStatus,
        provider: row.provider,
        recipient: row.recipients[0] ?? null,
        businessId: row.businessId,
        businessName: row.businessName,
        senderEmail: row.senderEmail,
        sentAt: row.sentAt,
        createdAt: row.createdAt,
      }),
    ),
    total: Number(totalRows[0]?.count ?? 0),
  };
}

/**
 * Paginated transactional email list for `/admin/emails`.
 *
 * Search matches subject, any recipient, or the idempotency key as a
 * case-insensitive substring. Default ordering is `createdAt` DESC.
 */
export const listAdminEmails = cache(
  async (
    input: AdminEmailsListFilters,
  ): Promise<AdminPaginatedResult<AdminEmailRow>> => {
    await requireAdminUser();

    const filters = adminEmailsListFiltersSchema.parse(input);
    return listAdminEmailsInner(filters);
  },
);

async function getAdminEmailDetailCoreInner(
  emailId: string,
): Promise<AdminEmailDetailCore | null> {
  const [row] = await db
    .select({
      id: emailOutbox.id,
      businessId: emailOutbox.businessId,
      businessName: businesses.name,
      type: emailOutbox.type,
      recipients: emailOutbox.to,
      subject: emailOutbox.subject,
      status: emailOutbox.status,
      provider: emailOutbox.provider,
      providerMessageId: emailOutbox.providerMessageId,
      attempts: emailOutbox.attempts,
      lastError: emailOutbox.lastError,
      idempotencyKey: emailOutbox.idempotencyKey,
      sentAt: emailOutbox.sentAt,
      createdAt: emailOutbox.createdAt,
      updatedAt: emailOutbox.updatedAt,
    })
    .from(emailOutbox)
    .leftJoin(businesses, eq(businesses.id, emailOutbox.businessId))
    .where(eq(emailOutbox.id, emailId))
    .limit(1);

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    businessId: row.businessId,
    businessName: row.businessName,
    type: row.type,
    recipients: row.recipients,
    subject: row.subject,
    bodyRedacted: row.type === "auth",
    status: row.status as EmailOutboxStatus,
    provider: row.provider,
    providerMessageId: row.providerMessageId,
    attempts: row.attempts,
    lastError: row.lastError,
    idempotencyKey: row.idempotencyKey,
    sentAt: row.sentAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Body slice of `/admin/emails/[emailId]`.
 *
 * Privacy contract: auth email bodies never leave the database. The row
 * type is read first and the body select only runs for non-auth types,
 * so verification codes and magic links cannot reach the browser even
 * through the RSC payload. `cc`/`bcc` are never selected at all.
 */
async function getAdminEmailBodyInner(
  emailId: string,
): Promise<AdminEmailBody | null> {
  const [row] = await db
    .select({ type: emailOutbox.type })
    .from(emailOutbox)
    .where(eq(emailOutbox.id, emailId))
    .limit(1);

  if (!row) {
    return null;
  }

  if (row.type === "auth") {
    return { html: null, textBody: null, bodyRedacted: true };
  }

  const [bodyRow] = await db
    .select({
      html: emailOutbox.html,
      textBody: emailOutbox.textBody,
    })
    .from(emailOutbox)
    .where(eq(emailOutbox.id, emailId))
    .limit(1);

  return {
    html: bodyRow?.html ?? null,
    textBody: bodyRow?.textBody ?? null,
    bodyRedacted: false,
  };
}

async function getAdminEmailTimelineInner(
  emailId: string,
): Promise<AdminEmailAttempt[]> {
  const attemptRows = await db
    .select({
      id: emailAttempts.id,
      provider: emailAttempts.provider,
      status: emailAttempts.status,
      errorMessage: emailAttempts.errorMessage,
      retryable: emailAttempts.retryable,
      createdAt: emailAttempts.createdAt,
    })
    .from(emailAttempts)
    .where(eq(emailAttempts.emailOutboxId, emailId))
    .orderBy(asc(emailAttempts.createdAt), asc(emailAttempts.id));

  return attemptRows.map((attempt) => ({
    id: attempt.id,
    provider: attempt.provider,
    status: attempt.status,
    errorMessage: attempt.errorMessage,
    retryable: attempt.retryable,
    createdAt: attempt.createdAt,
  }));
}

/**
 * Staged detail payloads for `/admin/emails/[emailId]`.
 *
 * The core row (identity, delivery state, recipients) paints the header,
 * delivery section, and business sidebar first; the (potentially large)
 * body and the provider-attempt timeline each stream behind their own
 * boundary.
 */
export const getAdminEmailDetailCore = cache(
  async (emailId: string): Promise<AdminEmailDetailCore | null> => {
    await requireAdminUser();

    return getAdminEmailDetailCoreInner(emailId);
  },
);

export const getAdminEmailBody = cache(
  async (emailId: string): Promise<AdminEmailBody | null> => {
    await requireAdminUser();

    return getAdminEmailBodyInner(emailId);
  },
);

export const getAdminEmailTimeline = cache(
  async (emailId: string): Promise<AdminEmailAttempt[]> => {
    await requireAdminUser();

    return getAdminEmailTimelineInner(emailId);
  },
);
