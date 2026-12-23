import "server-only";

import { and, asc, count, desc, eq } from "drizzle-orm";

import { requireAdminUser } from "@/features/admin/access";
import { db } from "@/lib/db/client";
import { jobs, type JobStatus } from "@/lib/db/schema";

export type AdminJobRow = {
  id: string;
  jobName: string;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  runAt: Date;
  createdAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
  lastError: string | null;
};

export type AdminJobsOverview = {
  counts: Record<JobStatus, number>;
  waiting: AdminJobRow[];
  failed: AdminJobRow[];
  recent: AdminJobRow[];
};

const jobColumns = {
  id: jobs.id,
  jobName: jobs.jobName,
  status: jobs.status,
  attempts: jobs.attempts,
  maxAttempts: jobs.maxAttempts,
  runAt: jobs.runAt,
  createdAt: jobs.createdAt,
  startedAt: jobs.startedAt,
  finishedAt: jobs.finishedAt,
  lastError: jobs.lastError,
};

const recentLimit = 25;

export async function getAdminJobsOverview(): Promise<AdminJobsOverview> {
  await requireAdminUser();

  const [statusRows, waiting, failed, recent] = await Promise.all([
    db
      .select({ status: jobs.status, count: count() })
      .from(jobs)
      .groupBy(jobs.status),
    db
      .select(jobColumns)
      .from(jobs)
      .where(eq(jobs.status, "pending"))
      .orderBy(asc(jobs.runAt))
      .limit(recentLimit),
    db
      .select(jobColumns)
      .from(jobs)
      .where(eq(jobs.status, "failed"))
      .orderBy(desc(jobs.finishedAt), desc(jobs.createdAt))
      .limit(recentLimit),
    db.select(jobColumns).from(jobs).orderBy(desc(jobs.createdAt)).limit(recentLimit),
  ]);

  const counts: Record<JobStatus, number> = {
    pending: 0,
    running: 0,
    succeeded: 0,
    failed: 0,
  };
  for (const row of statusRows) {
    counts[row.status] = Number(row.count ?? 0);
  }

  return { counts, waiting, failed, recent };
}
