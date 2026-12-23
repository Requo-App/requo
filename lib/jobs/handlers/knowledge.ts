import { processKnowledgeFile } from "@/features/knowledge/processing";
import { defineJobHandler } from "./define";
import { and, asc, inArray, lt } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { businessKnowledgeFiles } from "@/lib/db/schema";
import {
  inngestEvents,
  type KnowledgeFileUploadedEventData,
} from "@/lib/inngest/events";

export const processKnowledgeFileUpload = defineJobHandler(
  {
    id: "knowledge-file-uploaded",
    name: "Process uploaded knowledge file",
    triggers: [{ event: inngestEvents.knowledgeFileUploaded }],
    retries: 2,
    concurrency: {
      limit: 5,
      key: "event.data.businessId",
    },
  },
  async ({ event, step }) => {
    const data = event.data as KnowledgeFileUploadedEventData;

    return step.run("extract-chunk-embed-knowledge-file", async () => {
      const result = await processKnowledgeFile({
        businessId: data.businessId,
        fileId: data.fileId,
      });

      return result;
    });
  },
);

/**
 * Retries knowledge files left pending/processing after a queue outage or a
 * server restart. Files uploaded while Inngest was unreachable stay stored
 * and are picked up by this scheduled job.
 */
export async function recoverStaleKnowledgeFiles(): Promise<{
  processed: number;
  ready: number;
  failed: number;
}> {
  const staleBefore = new Date(Date.now() - 5 * 60 * 1000);
  const rows = await db
    .select({ id: businessKnowledgeFiles.id, businessId: businessKnowledgeFiles.businessId })
    .from(businessKnowledgeFiles)
    .where(
      and(
        inArray(businessKnowledgeFiles.status, ["pending", "processing"]),
        lt(businessKnowledgeFiles.updatedAt, staleBefore),
      ),
    )
    .orderBy(asc(businessKnowledgeFiles.updatedAt))
    .limit(20);

  let ready = 0;
  let failed = 0;
  for (const row of rows) {
    const result = await processKnowledgeFile({
      businessId: row.businessId,
      fileId: row.id,
    });
    if (result.ok) ready++;
    else failed++;
  }
  return { processed: rows.length, ready, failed };
}
