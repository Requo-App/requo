/** Analytics benchmark rows and business size-tier lookup. */
import "server-only";

import { and, eq, gte, isNull, sql } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  analyticsBenchmarks,
  inquiries,
} from "@/lib/db/schema";
import type {
  AnalyticsBenchmarkRow,
} from "@/features/analytics/types";
import { num } from "./queries-shared";
export async function getBenchmarkRows({
  industryCategory,
  sizeTier,
  own,
}: {
  industryCategory: string | null;
  sizeTier: string | null;
  own: {
    formConversionRate: number | null;
    quoteAcceptanceRate: number | null;
    avgResponseHours: number | null;
  };
}): Promise<AnalyticsBenchmarkRow[]> {
  if (!industryCategory) return [];

  const rows = await db
    .select({
      metricKey: analyticsBenchmarks.metricKey,
      sizeTier: analyticsBenchmarks.sizeTier,
      medianValue: analyticsBenchmarks.medianValue,
      businessCount: analyticsBenchmarks.businessCount,
    })
    .from(analyticsBenchmarks)
    .where(eq(analyticsBenchmarks.industryCategory, industryCategory));

  const definitions: Array<{
    key: string;
    label: string;
    yours: number | null;
    format: "percent" | "hours";
    lowerIsBetter: boolean;
  }> = [
    {
      key: "formConversionRate",
      label: "Quotes sent per inquiry",
      yours: own.formConversionRate,
      format: "percent",
      lowerIsBetter: false,
    },
    {
      key: "quoteAcceptanceRate",
      label: "Quote acceptance rate",
      yours: own.quoteAcceptanceRate,
      format: "percent",
      lowerIsBetter: false,
    },
    {
      key: "avgResponseHours",
      label: "Time to quote",
      yours: own.avgResponseHours,
      format: "hours",
      lowerIsBetter: true,
    },
  ];

  return definitions.flatMap((definition) => {
    const matches = rows.filter((row) => row.metricKey === definition.key);
    if (matches.length === 0) return [];

    const preferred =
      (sizeTier
        ? matches.find((row) => row.sizeTier === sizeTier)
        : undefined) ??
      matches.reduce((best, row) =>
        row.businessCount > best.businessCount ? row : best,
      );

    return [
      {
        key: definition.key,
        label: definition.label,
        yours: definition.yours,
        median: preferred.medianValue,
        businessCount: preferred.businessCount,
        format: definition.format,
        lowerIsBetter: definition.lowerIsBetter,
      },
    ];
  });
}

export async function getSizeTierForBusiness(businessId: string): Promise<string> {
  const monthStart = new Date(Date.now() - 30 * 86_400_000);
  const [row] = await db
    .select({ value: sql<number>`count(*)` })
    .from(inquiries)
    .where(
      and(
        eq(inquiries.businessId, businessId),
        isNull(inquiries.deletedAt),
        gte(inquiries.submittedAt, monthStart),
      ),
    );

  const monthlyInquiries = num(row?.value);
  if (monthlyInquiries < 50) return "small";
  if (monthlyInquiries <= 200) return "medium";
  return "large";
}

