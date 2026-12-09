/**
 * Performance goals/reporting rows: goal progress, scheduled reports, annotations.
 *
 * Extracted from `queries-performance.ts`, which composes these rows
 * into the performance payload.
 */
import "server-only";

import { and, asc, eq, gte, lt } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  analyticsAnnotations,
  analyticsGoalThresholds,
  analyticsScheduledReports,
} from "@/lib/db/schema";
import {
  ANALYTICS_GOAL_METRICS,
  type AnalyticsGoalMetricKey,
} from "@/features/analytics/lib/goal-metrics";
import type {
  AnalyticsAnnotation,
  AnalyticsGoalRow,
  AnalyticsScheduledReport,
  OverviewPeriod,
} from "@/features/analytics/types";

import { rate, toIso } from "./queries-shared";
import { type TimingWindow } from "./queries-timing";

export async function getGoalRows(
  businessId: string,
  current: OverviewPeriod,
  timing: TimingWindow,
): Promise<AnalyticsGoalRow[]> {
  const rows = await db
    .select({
      metricKey: analyticsGoalThresholds.metricKey,
      targetValue: analyticsGoalThresholds.targetValue,
    })
    .from(analyticsGoalThresholds)
    .where(eq(analyticsGoalThresholds.businessId, businessId));

  const currents: Record<AnalyticsGoalMetricKey, number> = {
    inquiries: current.inquiries,
    quotesSent: current.quotesSent,
    quotesAccepted: current.quotesAccepted,
    winRate: current.winRate * 100,
    revenueWon: current.revenueWonInCents / 100,
    formConversionRate: rate(current.inquiriesWithQuote, current.inquiries) * 100,
    quoteAcceptanceRate: current.acceptanceRate * 100,
    avgResponseHours: timing.avgTimeToQuoteHours ?? 0,
  };

  const definitions = new Map(
    ANALYTICS_GOAL_METRICS.map((metric) => [
      metric.key,
      {
        label: metric.label,
        current: currents[metric.key],
        format: metric.format,
        lowerIsBetter: metric.lowerIsBetter,
      },
    ]),
  );

  return rows.flatMap((row) => {
    const definition = definitions.get(row.metricKey as AnalyticsGoalMetricKey);
    if (!definition) return [];

    return [
      {
        metricKey: row.metricKey,
        label: definition.label,
        target: row.targetValue,
        current: definition.current,
        format: definition.format,
        lowerIsBetter: definition.lowerIsBetter,
      },
    ];
  });
}

export async function getScheduledReportRows(
  businessId: string,
): Promise<AnalyticsScheduledReport[]> {
  const rows = await db
    .select({
      id: analyticsScheduledReports.id,
      recipientEmails: analyticsScheduledReports.recipientEmails,
      schedule: analyticsScheduledReports.schedule,
      timezone: analyticsScheduledReports.timezone,
      enabled: analyticsScheduledReports.enabled,
      lastSentAt: analyticsScheduledReports.lastSentAt,
    })
    .from(analyticsScheduledReports)
    .where(eq(analyticsScheduledReports.businessId, businessId));

  return rows.map((row) => ({
    id: row.id,
    recipientEmails: row.recipientEmails,
    schedule: row.schedule,
    timezone: row.timezone,
    enabled: row.enabled,
    lastSentAt: row.lastSentAt ? row.lastSentAt.toISOString() : null,
  }));
}

export async function getAnnotationRows(
  businessId: string,
  since: Date,
  until: Date,
): Promise<AnalyticsAnnotation[]> {
  const rows = await db
    .select({
      id: analyticsAnnotations.id,
      date: analyticsAnnotations.date,
      label: analyticsAnnotations.label,
      color: analyticsAnnotations.color,
    })
    .from(analyticsAnnotations)
    .where(
      and(
        eq(analyticsAnnotations.businessId, businessId),
        gte(analyticsAnnotations.date, toIso(since)),
        lt(analyticsAnnotations.date, toIso(until)),
      ),
    )
    .orderBy(asc(analyticsAnnotations.date));

  return rows;
}
