import { cleanupTokenLogs } from "@/lib/ai/token-log-cleanup";
import { makeCronRoute } from "@/lib/security/cron";

export const maxDuration = 30;

/**
 * Legacy cron route (kept for one release): clean up AI token logs older than
 * 90 days. Runs daily at 03:00 UTC through the Inngest `cron-token-log-cleanup`
 * function; external schedulers should stop calling this.
 */
export const GET = makeCronRoute(cleanupTokenLogs);
