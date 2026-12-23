import { processExpiredSubscriptions } from "@/lib/billing/jobs/expire-subscriptions";
import { makeCronRoute } from "@/lib/security/cron";

export const maxDuration = 30;

/**
 * Legacy cron route (kept for one release): expire canceled subscriptions
 * past their period end, past-due subscriptions past the grace window, and Pro
 * trials past `trialEndsAt`. Runs daily at 02:00 UTC through the Inngest
 * `cron-expire-subscriptions` function; external schedulers should stop
 * calling this.
 */
export const GET = makeCronRoute(processExpiredSubscriptions);
