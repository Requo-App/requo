/** Health-report summary roll-up across categories. */

import type {
  AdminHealthCheckCategory,
  AdminHealthCheckResult,
  AdminHealthCheckStatus,
  AdminHealthReport,
  AdminHealthSummary,
} from "./health-checks-types";
function summarizeCategory(
  results: AdminHealthCheckResult[],
  category: AdminHealthCheckCategory,
): AdminHealthCheckStatus | "mixed" {
  const categoryResults = results.filter((r) => r.category === category);
  if (categoryResults.length === 0) return "skip";

  const statuses = new Set(categoryResults.map((r) => r.status));
  if (statuses.has("fail")) return "fail";
  if (statuses.has("warn")) return "warn";
  if (statuses.size === 1 && statuses.has("pass")) return "pass";
  if (statuses.size === 1 && statuses.has("skip")) return "skip";
  return "mixed";
}

export function buildAdminHealthSummary(
  report: AdminHealthReport,
): AdminHealthSummary {
  const categories: AdminHealthCheckCategory[] = [
    "core",
    "email",
    "ai",
    "jobs",
    "cache",
    "billing",
    "push",
  ];

  const byCategory = Object.fromEntries(
    categories.map((category) => [
      category,
      summarizeCategory(report.results, category),
    ]),
  ) as AdminHealthSummary["byCategory"];

  return {
    critical: report.critical,
    warnings: report.warnings,
    healthy: report.healthy,
    byCategory,
    checkedAt: new Date(),
  };
}
