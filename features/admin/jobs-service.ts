import "server-only";

import { and, eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { jobs } from "@/lib/db/schema";

/** Requeue one failed job and reset its attempts for a clean retry. */
export async function retryFailedJob(jobId: string): Promise<{
  id: string;
  jobName: string;
} | null> {
  const now = new Date();
  const [updated] = await db
    .update(jobs)
    .set({
      status: "pending",
      attempts: 0,
      runAt: now,
      lastError: null,
      lockedAt: null,
      lockedBy: null,
      startedAt: null,
      finishedAt: null,
      updatedAt: now,
    })
    .where(and(eq(jobs.id, jobId), eq(jobs.status, "failed")))
    .returning({ id: jobs.id, jobName: jobs.jobName });

  return updated ?? null;
}
