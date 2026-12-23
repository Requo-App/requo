import { cleanupOrphanedInquiryAttachments } from "@/features/inquiries/attachment-cleanup";
import { makeCronRoute } from "@/lib/security/cron";

export const maxDuration = 30;

/**
 * Legacy cron route (kept for one release): remove inquiry attachment uploads
 * that were never attached to an inquiry. Runs daily at 05:00 UTC through the
 * Inngest `cron-cleanup-inquiry-uploads` function; external schedulers should
 * stop calling this.
 */
export const GET = makeCronRoute(cleanupOrphanedInquiryAttachments);
