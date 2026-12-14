/** Admin recent-activity feed query with audit deep links. */
/**
 * Admin dashboard landing queries: counts, overview metrics, recent activity.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import {
  and,
  desc,
  eq,
  isNotNull,
  isNull,
} from "drizzle-orm";

import { requireAdminUser } from "@/features/admin/access";
import {
  ADMIN_DASHBOARD_TARGET_ID,
  ADMIN_MAX_RECENT_ACTIVITY_LIMIT,
  ADMIN_RECENT_ACTIVITY_LIMIT,
} from "@/features/admin/constants";
import { getAdminActionLabel } from "@/features/admin/labels";
import {
  ADMIN_AUDIT_LOGS_PATH,
  getAdminBusinessDetailPath,
  getAdminEmailDetailPath,
  getAdminInquiryDetailPath,
  getAdminInvoiceDetailPath,
  getAdminQuoteDetailPath,
  getAdminUserDetailPath,
} from "@/features/admin/navigation";
import type {
  AdminRecentActivityItem,
} from "@/features/admin/types";
import { db } from "@/lib/db/client";
import {
  adminAuditLogs,
  businesses,
  emailOutbox,
  inquiries,
  quotes,
} from "@/lib/db/schema";

/** Cache life used by the landing dashboard counts (Req 2.3: ≤ 60s). */

/**
 * Where a recent audit row should link.
 *
 * Every admin detail route exists now, so each target type deep-links to
 * its own page. Unknown types fall back to the audit log — which supports
 * `targetType`/`targetId` filtering and is never a dead link.
 */
function buildAdminAuditActivityHref(
  targetType: string,
  targetId: string,
): string {
  if (!targetId || targetId === ADMIN_DASHBOARD_TARGET_ID) {
    return ADMIN_AUDIT_LOGS_PATH;
  }

  switch (targetType) {
    case "user":
      return getAdminUserDetailPath(targetId);
    case "business":
      return getAdminBusinessDetailPath(targetId);
    case "inquiry":
      return getAdminInquiryDetailPath(targetId);
    case "quote":
      return getAdminQuoteDetailPath(targetId);
    case "invoice":
      return getAdminInvoiceDetailPath(targetId);
    case "email":
      return getAdminEmailDetailPath(targetId);
    default:
      return ADMIN_AUDIT_LOGS_PATH;
  }
}

/**
 * Merged activity feed for the Overview page.
 *
 * Four independent `ORDER BY <time> DESC LIMIT n` queries — each one hits an
 * index whose first column is (or leads with) that timestamp where one exists
 * — merged and re-sorted in JS. This is deliberately *not* a SQL `UNION`,
 * because the four sources have different shapes and no shared sort key that
 * Postgres could exploit without materialising all four anyway.
 *
 * `limit` is clamped so a crafted URL cannot turn the feed into a table dump.
 */
export async function getAdminRecentActivity(
  limit: number = ADMIN_RECENT_ACTIVITY_LIMIT,
): Promise<AdminRecentActivityItem[]> {
  await requireAdminUser();

  const boundedLimit = Math.min(
    Math.max(1, Math.trunc(limit)),
    ADMIN_MAX_RECENT_ACTIVITY_LIMIT,
  );

  const [auditRows, inquiryRows, quoteRows, emailRows] = await Promise.all([
    db
      .select({
        id: adminAuditLogs.id,
        action: adminAuditLogs.action,
        adminEmail: adminAuditLogs.adminEmail,
        targetType: adminAuditLogs.targetType,
        targetId: adminAuditLogs.targetId,
        createdAt: adminAuditLogs.createdAt,
      })
      .from(adminAuditLogs)
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(boundedLimit),
    db
      .select({
        id: inquiries.id,
        subject: inquiries.subject,
        customerName: inquiries.customerName,
        submittedAt: inquiries.submittedAt,
        businessName: businesses.name,
      })
      .from(inquiries)
      .leftJoin(businesses, eq(businesses.id, inquiries.businessId))
      .where(isNull(inquiries.deletedAt))
      .orderBy(desc(inquiries.submittedAt))
      .limit(boundedLimit),
    db
      .select({
        id: quotes.id,
        quoteNumber: quotes.quoteNumber,
        customerName: quotes.customerName,
        sentAt: quotes.sentAt,
        totalInCents: quotes.totalInCents,
        currency: quotes.currency,
        businessName: businesses.name,
      })
      .from(quotes)
      .leftJoin(businesses, eq(businesses.id, quotes.businessId))
      .where(and(isNotNull(quotes.sentAt), isNull(quotes.deletedAt)))
      .orderBy(desc(quotes.sentAt))
      .limit(boundedLimit),
    db
      .select({
        id: emailOutbox.id,
        subject: emailOutbox.subject,
        status: emailOutbox.status,
        recipients: emailOutbox.to,
        createdAt: emailOutbox.createdAt,
        businessName: businesses.name,
      })
      .from(emailOutbox)
      .leftJoin(businesses, eq(businesses.id, emailOutbox.businessId))
      .orderBy(desc(emailOutbox.createdAt))
      .limit(boundedLimit),
  ]);

  const items: AdminRecentActivityItem[] = [
    ...auditRows.map((row) => ({
      id: `audit:${row.id}`,
      kind: "audit" as const,
      title: getAdminActionLabel(row.action),
      subtitle: row.adminEmail,
      occurredAt: row.createdAt,
      href: buildAdminAuditActivityHref(row.targetType, row.targetId),
    })),
    ...inquiryRows.map((row) => ({
      id: `inquiry:${row.id}`,
      kind: "inquiry" as const,
      title: row.subject?.trim() || `Inquiry from ${row.customerName}`,
      subtitle: [row.customerName, row.businessName]
        .filter(Boolean)
        .join(" · "),
      occurredAt: row.submittedAt,
      href: getAdminInquiryDetailPath(row.id),
    })),
    ...quoteRows
      .filter((row) => row.sentAt !== null)
      .map((row) => ({
        id: `quote:${row.id}`,
        kind: "quote" as const,
        title: `Quote ${row.quoteNumber} sent`,
        subtitle: [row.businessName, row.customerName]
          .filter(Boolean)
          .join(" · "),
        occurredAt: row.sentAt as Date,
        href: getAdminQuoteDetailPath(row.id),
      })),
    ...emailRows.map((row) => ({
      id: `email:${row.id}`,
      kind: "email" as const,
      title: row.subject,
      subtitle: [row.businessName, row.recipients?.[0]]
        .filter(Boolean)
        .join(" · "),
      occurredAt: row.createdAt,
      href: getAdminEmailDetailPath(row.id),
    })),
  ];

  items.sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());

  return items.slice(0, boundedLimit);
}

