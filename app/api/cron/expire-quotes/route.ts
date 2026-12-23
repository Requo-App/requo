import { makeCronRoute } from "@/lib/security/cron";
import { syncExpiredQuotesGlobal } from "@/features/quotes/mutations";

export const maxDuration = 30;

/**
 * Legacy cron route (kept for one release): expire stale quotes whose validity
 * date has passed. Runs daily at 01:00 UTC through the Inngest
 * `cron-expire-quotes` function; external schedulers should stop calling this.
 */
export const GET = makeCronRoute(syncExpiredQuotesGlobal);
