/**
 * Admin dashboard landing queries: counts, overview metrics, recent activity.
 *
 * Extracted from `queries.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

export { getAdminDashboardCounts } from "./queries-dashboard-counts";
export { getAdminOverviewMetrics } from "./queries-dashboard-metrics";
export { getAdminRecentActivity } from "./queries-dashboard-activity";
