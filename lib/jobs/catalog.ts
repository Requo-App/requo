import { inngestEvents } from "@/lib/inngest/events";

import type { JobCatalogEntry } from "./types";

export const jobCatalog: readonly JobCatalogEntry[] = [
  { id: "cron-follow-up-reminders", name: "Send follow-up reminders", schedule: "0 8 * * *", retries: 2 },
  { id: "cron-follow-up-auto-send", name: "Send automatic follow-ups", schedule: "0 * * * *", retries: 2, concurrency: { limit: 1 } },
  { id: "cron-auto-follow-ups", name: "Send quote auto follow-ups", schedule: "0 * * * *", retries: 2, concurrency: { limit: 1 } },
  { id: "cron-quote-viewed-follow-ups", name: "Create follow-ups for viewed quotes", schedule: "0 7 * * *", retries: 2 },
  { id: "cron-quote-expiring-soon", name: "Notify owners about expiring quotes", schedule: "0 8 * * *", retries: 2 },
  { id: "cron-auto-archive-stale-inquiries", name: "Archive stale inquiries", schedule: "0 3 * * *", retries: 2 },
  { id: "cron-analytics-rollup", name: "Compute analytics daily rollups", schedule: "0 4 * * *", retries: 2, concurrency: { limit: 1 } },
  { id: "cron-analytics-digest", name: "Send analytics digest emails", schedule: "0 9 * * 1", retries: 2, concurrency: { limit: 1 } },
  { id: "cron-analytics-scheduled-reports", name: "Send scheduled analytics reports", schedule: "0 * * * *", retries: 2, concurrency: { limit: 1 } },
  { id: "cron-analytics-benchmarks", name: "Compute analytics benchmarks", schedule: "0 3 1 * *", retries: 2, concurrency: { limit: 1 } },
  { id: "cron-invoice-overdue", name: "Notify owners about overdue invoices", schedule: "0 8 * * *", retries: 2 },
  { id: "cron-expire-agent-sessions", name: "Expire abandoned Agent sessions", schedule: "0 * * * *", retries: 2 },
  { id: "cron-embedding-backfill", name: "Backfill missing embeddings", schedule: "0 * * * *", retries: 2, concurrency: { limit: 1 } },
  { id: "cron-expire-quotes", name: "Expire stale quotes", schedule: "0 1 * * *", retries: 2 },
  { id: "cron-expire-subscriptions", name: "Expire subscriptions and trials", schedule: "0 2 * * *", retries: 2 },
  { id: "cron-token-log-cleanup", name: "Delete expired AI token logs", schedule: "0 3 * * *", retries: 2 },
  { id: "cron-expire-approvals", name: "Expire approvals and send reminders", schedule: "0 4 * * *", retries: 2 },
  { id: "cron-cleanup-inquiry-uploads", name: "Remove orphaned inquiry uploads", schedule: "0 5 * * *", retries: 2 },
  { id: "cron-knowledge-pending-recovery", name: "Retry pending knowledge file processing", schedule: "*/10 * * * *", retries: 2 },
  { id: "push-inquiry-received", name: "Push notification for new inquiry", event: inngestEvents.pushInquiryReceived, retries: 2 },
  { id: "push-quote-sent", name: "Push notification for quote sent", event: inngestEvents.pushQuoteSent, retries: 2 },
  { id: "push-quote-response", name: "Push notification for quote response", event: inngestEvents.pushQuoteResponse, retries: 2 },
  { id: "push-quote-discussion-message", name: "Push notification for a quote discussion message", event: inngestEvents.pushQuoteDiscussionMessage, retries: 2 },
  { id: "push-invoice-sent", name: "Push notification for invoice sent", event: inngestEvents.pushInvoiceSent, retries: 2 },
  { id: "push-invoice-paid", name: "Push notification for invoice paid", event: inngestEvents.pushInvoicePaid, retries: 2 },
  { id: "push-invoice-overdue", name: "Push notification for overdue invoice", event: inngestEvents.pushInvoiceOverdue, retries: 2 },
  { id: "enable-quote-auto-follow-up", name: "Enable quote auto follow-up", event: inngestEvents.enableQuoteAutoFollowUp, retries: 2 },
  { id: "inquiry-qualified-ai-draft", name: "Generate AI draft quote for qualified inquiry", event: inngestEvents.inquiryQualified, retries: 2, concurrency: { limit: 5, key: "businessId" } },
  { id: "knowledge-file-uploaded", name: "Process uploaded knowledge file", event: inngestEvents.knowledgeFileUploaded, retries: 2, concurrency: { limit: 5, key: "businessId" } },
];

const byId = new Map(jobCatalog.map((job) => [job.id, job]));
const byEvent = new Map(
  jobCatalog.flatMap((job) => (job.event ? [[job.event, job] as const] : [])),
);

export function getJobCatalogEntry(id: string): JobCatalogEntry | undefined {
  return byId.get(id);
}

export function getJobCatalogEntryByEvent(event: string): JobCatalogEntry | undefined {
  return byEvent.get(event);
}

export function getCronJobs(): JobCatalogEntry[] {
  return jobCatalog.filter((job) => Boolean(job.schedule));
}
