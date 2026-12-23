import "server-only";

import * as cronHandlers from "./handlers/cron";
import * as eventHandlers from "./handlers/events";
import * as knowledgeHandlers from "./handlers/knowledge";
import { jobCatalog } from "./catalog";
import type { JobContext, JobDefinition, JobHandler } from "./types";

const handlers: Record<string, JobHandler> = {
  "cron-follow-up-reminders": cronHandlers.followUpRemindersCron,
  "cron-follow-up-auto-send": cronHandlers.followUpAutoSendCron,
  "cron-auto-follow-ups": cronHandlers.autoFollowUpsCron,
  "cron-quote-viewed-follow-ups": cronHandlers.quoteViewedFollowUpsCron,
  "cron-quote-expiring-soon": cronHandlers.quoteExpiringSoonCron,
  "cron-auto-archive-stale-inquiries": cronHandlers.autoArchiveStaleInquiriesCron,
  "cron-analytics-rollup": cronHandlers.analyticsRollupCron,
  "cron-analytics-digest": cronHandlers.analyticsDigestCron,
  "cron-analytics-scheduled-reports": cronHandlers.analyticsScheduledReportsCron,
  "cron-analytics-benchmarks": cronHandlers.analyticsBenchmarksCron,
  "cron-invoice-overdue": cronHandlers.invoiceOverdueCron,
  "cron-expire-agent-sessions": cronHandlers.expireAgentSessionsCron,
  "cron-embedding-backfill": cronHandlers.embeddingBackfillCron,
  "cron-expire-quotes": cronHandlers.expireQuotesCron,
  "cron-expire-subscriptions": cronHandlers.expireSubscriptionsCron,
  "cron-token-log-cleanup": cronHandlers.tokenLogCleanupCron,
  "cron-expire-approvals": cronHandlers.expireApprovalsCron,
  "cron-cleanup-inquiry-uploads": cronHandlers.cleanupInquiryUploadsCron,
  "cron-knowledge-pending-recovery": knowledgeHandlers.recoverStaleKnowledgeFiles,
  "push-inquiry-received": eventHandlers.pushInquiryReceived,
  "push-quote-sent": eventHandlers.pushQuoteSent,
  "push-quote-response": eventHandlers.pushQuoteResponse,
  "push-quote-discussion-message": eventHandlers.pushQuoteDiscussionMessage,
  "push-invoice-sent": eventHandlers.pushInvoiceSent,
  "push-invoice-paid": eventHandlers.pushInvoicePaid,
  "push-invoice-overdue": eventHandlers.pushInvoiceOverdue,
  "enable-quote-auto-follow-up": eventHandlers.enableQuoteAutoFollowUp,
  "inquiry-qualified-ai-draft": eventHandlers.inquiryQualifiedAiDraft,
  "knowledge-file-uploaded": knowledgeHandlers.processKnowledgeFileUpload,
};

export const jobs: readonly JobDefinition[] = jobCatalog.map((entry) => {
  const handler = handlers[entry.id];
  if (!handler) {
    throw new Error(`Missing handler for job ${entry.id}`);
  }
  return { ...entry, handler };
});

const byId = new Map(jobs.map((job) => [job.id, job]));

export function getJobDefinition(id: string): JobDefinition | undefined {
  return byId.get(id);
}

export async function runJobHandler(
  id: string,
  payload: unknown,
  ctx: JobContext,
): Promise<unknown> {
  const job = getJobDefinition(id);
  if (!job) {
    throw new Error(`Unknown job: ${id}`);
  }
  return job.handler(payload, ctx);
}
