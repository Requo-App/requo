/**
 * Shared platform health checks for the admin console and dev CLI.
 *
 * Never exposes secret values — only status, safe messages, and durations.
 */

import {
  checkAdminAccess,
  checkAiProviders,
  checkBetterAuth,
  checkBilling,
  checkDatabase,
  checkEmail,
  checkEnvironment,
  checkInngest,
  checkPushNotifications,
  checkRedis,
  checkStorage,
  checkSupabase,
} from "./health-checks-checks";

export type {
  AdminConfigMatrixRow,
  AdminHealthCheckCategory,
  AdminHealthCheckResult,
  AdminHealthCheckStatus,
  AdminHealthReport,
  AdminHealthSummary,
} from "./health-checks-types";
export {
  getConfiguredAiProviderLabels,
  getConfiguredEmailProviderLabels,
} from "./health-checks-env";
export { buildAdminHealthSummary } from "./health-checks-summary";
export { getAdminConfigMatrix } from "./health-checks-config-matrix";
import type {
  AdminHealthCheckResult,
  AdminHealthReport,
} from "./health-checks-types";
import { getEnv } from "./health-checks-env";

export async function runAdminHealthChecks(): Promise<AdminHealthReport> {
  const startTime = performance.now();
  const envResult = await checkEnvironment();

  if (envResult.status === "fail") {
    const report: AdminHealthReport = {
      results: [envResult],
      totalDuration: Math.round(performance.now() - startTime),
      environment: getEnv("NODE_ENV") || "unknown",
      critical: 1,
      warnings: 0,
      healthy: 0,
    };
    return report;
  }

  const [
    dbResult,
    supabaseResult,
    storageResult,
    authResult,
    emailResult,
    aiResult,
    billingResult,
    redisResult,
    inngestResult,
    pushResult,
    adminAccessResult,
  ] = await Promise.all([
    checkDatabase(),
    checkSupabase(),
    checkStorage(),
    checkBetterAuth(),
    checkEmail(),
    checkAiProviders(),
    checkBilling(),
    checkRedis(),
    checkInngest(),
    checkPushNotifications(),
    checkAdminAccess(),
  ]);

  const results: AdminHealthCheckResult[] = [
    envResult,
    dbResult,
    supabaseResult,
    storageResult,
    authResult,
    emailResult,
    aiResult,
    billingResult,
    redisResult,
    inngestResult,
    pushResult,
    adminAccessResult,
  ];

  const critical = results.filter((r) => r.status === "fail").length;
  const warnings = results.filter((r) => r.status === "warn").length;
  const healthy = results.filter((r) => r.status === "pass").length;

  return {
    results,
    totalDuration: Math.round(performance.now() - startTime),
    environment: getEnv("NODE_ENV") || "development",
    critical,
    warnings,
    healthy,
  };
}
