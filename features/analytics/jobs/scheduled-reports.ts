import "server-only";

import { and, asc, eq, gte, isNull, sql } from "drizzle-orm";

import { renderAnalyticsScheduledReportEmail } from "@/emails/templates/analytics-scheduled-report";
import { resolveEffectivePlanFromSubscriptionFields } from "@/lib/billing/subscription-service";
import { getIdentity } from "@/lib/config/identity";
import { db } from "@/lib/db/client";
import {
  analyticsDailyRollups,
  analyticsScheduledReports,
  businesses,
} from "@/lib/db/schema";
import { businessSubscriptions } from "@/lib/db/schema/subscriptions";
import { sendEmailWithFallback } from "@/lib/email/send-email";
import { getEmailSender } from "@/lib/email/senders";
import {
  env,
  isAnalyticsScheduledReportEmailEnabled,
  isEmailConfigured,
} from "@/lib/env";
import { hasFeatureAccess } from "@/lib/plans/entitlements";

export type AnalyticsScheduledReportsSummary = {
  skipped?: boolean;
  reason?: string;
  totalEligible?: number;
  totalDue?: number;
  sent?: number;
  failed?: number;
  errors?: Array<{ reportId: string; error: string }>;
  nextCursor: string | null;
};

export type AnalyticsScheduledReportsOptions = {
  cursor?: string | null;
  limit?: number;
};

type ScheduledReportCursor = {
  reportId: string;
  recipientIndex: number;
};

function encodeReportCursor(cursor: ScheduledReportCursor): string {
  return JSON.stringify(cursor);
}

function decodeReportCursor(
  raw: string | null | undefined,
): ScheduledReportCursor | null {
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof (parsed as { reportId?: unknown }).reportId === "string" &&
      typeof (parsed as { recipientIndex?: unknown }).recipientIndex ===
        "number" &&
      Number.isInteger((parsed as { recipientIndex: number }).recipientIndex) &&
      (parsed as { recipientIndex: number }).recipientIndex >= 0
    ) {
      return parsed as ScheduledReportCursor;
    }
  } catch {
    // Invalid cursors behave like a fresh run.
  }

  return null;
}

const SCHEDULE_PERIODS_MS: Record<string, number> = {
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
  monthly: 30 * 24 * 60 * 60 * 1000,
};

const SCHEDULE_PERIOD_DAYS: Record<string, number> = {
  daily: 1,
  weekly: 7,
  monthly: 30,
};

const SCHEDULE_LABELS: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

function isReportDue(
  schedule: string,
  lastSentAt: Date | null,
  now: Date,
): boolean {
  const periodMs = SCHEDULE_PERIODS_MS[schedule];
  if (!periodMs) return false;

  if (!lastSentAt) return true;

  return now.getTime() - lastSentAt.getTime() >= periodMs;
}

type PeriodMetrics = {
  formViews: number;
  uniqueVisitors: number;
  inquirySubmissions: number;
  quotesSent: number;
  quotesAccepted: number;
  quotesRejected: number;
  revenueCents: number;
};

async function getPeriodMetrics(
  businessId: string,
  periodStart: Date,
  periodEnd: Date,
): Promise<PeriodMetrics> {
  const [result] = await db
    .select({
      formViews: sql<number>`coalesce(sum(${analyticsDailyRollups.formViews}), 0)`,
      uniqueVisitors: sql<number>`coalesce(sum(${analyticsDailyRollups.uniqueVisitors}), 0)`,
      inquirySubmissions: sql<number>`coalesce(sum(${analyticsDailyRollups.inquirySubmissions}), 0)`,
      quotesSent: sql<number>`coalesce(sum(${analyticsDailyRollups.quotesSent}), 0)`,
      quotesAccepted: sql<number>`coalesce(sum(${analyticsDailyRollups.quotesAccepted}), 0)`,
      quotesRejected: sql<number>`coalesce(sum(${analyticsDailyRollups.quotesRejected}), 0)`,
      revenueCents: sql<number>`coalesce(sum(${analyticsDailyRollups.revenueCents}), 0)`,
    })
    .from(analyticsDailyRollups)
    .where(
      and(
        eq(analyticsDailyRollups.businessId, businessId),
        sql`${analyticsDailyRollups.date} >= ${periodStart.toISOString().split("T")[0]}`,
        sql`${analyticsDailyRollups.date} < ${periodEnd.toISOString().split("T")[0]}`,
      ),
    );

  return {
    formViews: Number(result?.formViews ?? 0),
    uniqueVisitors: Number(result?.uniqueVisitors ?? 0),
    inquirySubmissions: Number(result?.inquirySubmissions ?? 0),
    quotesSent: Number(result?.quotesSent ?? 0),
    quotesAccepted: Number(result?.quotesAccepted ?? 0),
    quotesRejected: Number(result?.quotesRejected ?? 0),
    revenueCents: Number(result?.revenueCents ?? 0),
  };
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export async function sendAnalyticsScheduledReports(
  options: AnalyticsScheduledReportsOptions = {},
): Promise<AnalyticsScheduledReportsSummary> {
  if (!isAnalyticsScheduledReportEmailEnabled) {
    return { skipped: true, reason: "low_email_mode", nextCursor: null };
  }

  if (!isEmailConfigured) {
    return { skipped: true, reason: "email_not_configured", nextCursor: null };
  }

  const now = new Date();
  const maxSends = options.limit ?? Number.POSITIVE_INFINITY;
  const resume = decodeReportCursor(options.cursor);
  const reportConditions = [
    eq(analyticsScheduledReports.enabled, true),
    isNull(businesses.deletedAt),
  ];

  if (resume) {
    reportConditions.push(
      gte(analyticsScheduledReports.id, resume.reportId),
    );
  }

  const reports = await db
    .select({
      report: analyticsScheduledReports,
      business: {
        id: businesses.id,
        name: businesses.name,
        slug: businesses.slug,
      },
      subscription: {
        status: businessSubscriptions.status,
        plan: businessSubscriptions.plan,
        billingProvider: businessSubscriptions.billingProvider,
        currentPeriodEnd: businessSubscriptions.currentPeriodEnd,
        trialEndsAt: businessSubscriptions.trialEndsAt,
      },
    })
    .from(analyticsScheduledReports)
    .innerJoin(businesses, eq(analyticsScheduledReports.businessId, businesses.id))
    .leftJoin(
      businessSubscriptions,
      eq(businessSubscriptions.businessId, businesses.id),
    )
    .where(and(...reportConditions))
    .orderBy(asc(analyticsScheduledReports.id));

  const entitled = reports.filter((row) =>
    hasFeatureAccess(
      resolveEffectivePlanFromSubscriptionFields(row.subscription),
      "analyticsOperations",
    ),
  );

  const dueReports = entitled.filter((row) =>
    isReportDue(row.report.schedule, row.report.lastSentAt, now),
  );

  let sent = 0;
  let failed = 0;
  let sendsUsed = 0;
  let nextCursor: string | null = null;
  let stop = false;
  const errors: Array<{ reportId: string; error: string }> = [];

  const appUrl =
    env.NEXT_PUBLIC_APP_URL ||
    getIdentity().domain ||
    "https://app.requo.io";

  for (let index = 0; index < dueReports.length && !stop; index++) {
    const { report, business } = dueReports[index]!;
    const startIndex =
      resume && resume.reportId === report.id
        ? Math.min(resume.recipientIndex, report.recipientEmails.length)
        : 0;

    let partialReportCursor: ScheduledReportCursor | null = null;

    try {
      const periodDays = SCHEDULE_PERIOD_DAYS[report.schedule] ?? 7;
      const periodLabel = SCHEDULE_LABELS[report.schedule] ?? "Weekly";

      const periodEnd = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
      );
      const periodStart = new Date(periodEnd);
      periodStart.setUTCDate(periodStart.getUTCDate() - periodDays);

      const metrics = await getPeriodMetrics(business.id, periodStart, periodEnd);

      const formConversionRate =
        metrics.formViews > 0
          ? metrics.inquirySubmissions / metrics.formViews
          : 0;
      const quoteAcceptanceRate =
        metrics.quotesSent > 0
          ? metrics.quotesAccepted / metrics.quotesSent
          : 0;

      const dashboardUrl = `${appUrl}/${business.slug}/analytics`;

      const template = renderAnalyticsScheduledReportEmail({
        businessName: business.name,
        periodLabel,
        periodStart: formatDate(periodStart),
        periodEnd: formatDate(new Date(periodEnd.getTime() - 86400000)),
        metrics: [
          { label: "Form views", value: metrics.formViews },
          { label: "Unique visitors", value: metrics.uniqueVisitors },
          { label: "Inquiries", value: metrics.inquirySubmissions },
          { label: "Quotes sent", value: metrics.quotesSent },
          { label: "Quotes accepted", value: metrics.quotesAccepted },
          { label: "Quotes declined", value: metrics.quotesRejected },
          {
            label: "Form conversion rate",
            value: formConversionRate,
            format: "percent",
          },
          {
            label: "Quote acceptance rate",
            value: quoteAcceptanceRate,
            format: "percent",
          },
          { label: "Revenue", value: metrics.revenueCents, format: "currency" },
        ],
        dashboardUrl,
      });

      const periodKey = periodStart.toISOString().split("T")[0]!;

      for (
        let recipientIndex = startIndex;
        recipientIndex < report.recipientEmails.length;
        recipientIndex++
      ) {
        const recipientEmail = report.recipientEmails[recipientIndex]!;

        await sendEmailWithFallback({
          emailType: "notification",
          to: recipientEmail,
          from: getEmailSender("notification"),
          subject: template.subject,
          html: template.html,
          text: template.text,
          idempotencyKey: `analytics-scheduled-report:${report.id}:${periodKey}:${recipientEmail}`,
          businessId: business.id,
          metadata: {
            businessId: business.id,
            reportId: report.id,
            schedule: report.schedule,
            periodStart: periodKey,
            type: "analytics_scheduled_report",
          },
          tags: {
            type: "notification",
            event: "analytics_scheduled_report",
          },
        });

        sendsUsed++;

        if (
          sendsUsed >= maxSends &&
          recipientIndex + 1 < report.recipientEmails.length
        ) {
          partialReportCursor = {
            reportId: report.id,
            recipientIndex: recipientIndex + 1,
          };
          break;
        }
      }

      if (partialReportCursor) {
        // Leave lastSentAt untouched so the next step resumes the same
        // report at the next recipient.
        nextCursor = encodeReportCursor(partialReportCursor);
        stop = true;
        continue;
      }

      await db
        .update(analyticsScheduledReports)
        .set({ lastSentAt: now, updatedAt: now })
        .where(eq(analyticsScheduledReports.id, report.id));

      sent++;
    } catch (error) {
      failed++;
      const message = error instanceof Error ? error.message : "Unknown error";
      errors.push({ reportId: report.id, error: message });
      console.error(
        `[analytics-scheduled-reports] Failed for report ${report.id}:`,
        error,
      );
    }

    if (sendsUsed >= maxSends) {
      const nextReport = dueReports[index + 1];
      nextCursor = nextReport
        ? encodeReportCursor({
            reportId: nextReport.report.id,
            recipientIndex: 0,
          })
        : null;
      stop = true;
    }
  }

  return {
    totalEligible: entitled.length,
    totalDue: dueReports.length,
    sent,
    failed,
    ...(errors.length > 0 ? { errors } : {}),
    nextCursor,
  };
}
