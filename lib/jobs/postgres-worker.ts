import "server-only";

import { and, asc, count, eq, lt, lte, sql } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { jobs, jobSchedules } from "@/lib/db/schema";
import { newEntityId } from "@/lib/ids";
import { getCronJobs, getJobCatalogEntry } from "./catalog";
import { getNextCronRun } from "./cron";
import { runJobHandler } from "./registry";

export const STALE_JOB_MS = 10 * 60 * 1000;

/** Seed schedules and enqueue one job per due cron schedule, atomically. */
export async function enqueueDueJobs(now: Date = new Date()): Promise<number> {
  return db.transaction(async (tx) => {
    const lockResult = (await tx.execute(
      sql`select pg_try_advisory_xact_lock(hashtext('requo_jobs_scheduler')) as locked`,
    )) as Array<{ locked?: boolean }> | { rows?: Array<{ locked?: boolean }> };
    const lockRows = Array.isArray(lockResult) ? lockResult : lockResult.rows ?? [];
    if (!lockRows[0]?.locked) return 0;

    const cronJobs = getCronJobs();
    for (const job of cronJobs) {
      if (!job.schedule) continue;
      await tx
        .insert(jobSchedules)
        .values({
          jobName: job.id,
          nextRunAt: getNextCronRun(job.schedule, now),
          updatedAt: now,
        })
        .onConflictDoNothing();
    }

    const due = await tx
      .select()
      .from(jobSchedules)
      .where(lte(jobSchedules.nextRunAt, now))
      .for("update");

    let enqueued = 0;
    for (const row of due) {
      const def = getJobCatalogEntry(row.jobName);
      if (!def?.schedule) continue;
      await tx.insert(jobs).values({
        id: newEntityId(),
        jobName: def.id,
        payload: {},
        runAt: now,
        maxAttempts: def.retries + 1,
        createdAt: now,
        updatedAt: now,
      });
      await tx
        .update(jobSchedules)
        .set({ nextRunAt: getNextCronRun(def.schedule, now), updatedAt: now })
        .where(eq(jobSchedules.jobName, row.jobName));
      enqueued++;
    }
    return enqueued;
  });
}

export type ClaimedJob = typeof jobs.$inferSelect;

/** Claim one due pending job with row locking and registry concurrency limits. */
export async function claimNextJob(
  now: Date = new Date(),
  workerId = "worker",
): Promise<ClaimedJob | null> {
  return db.transaction(async (tx) => {
    const [candidate] = await tx
      .select()
      .from(jobs)
      .where(and(eq(jobs.status, "pending"), lte(jobs.runAt, now)))
      .orderBy(asc(jobs.runAt), asc(jobs.createdAt))
      .limit(1)
      .for("update", { skipLocked: true });

    if (!candidate) return null;
    const def = getJobCatalogEntry(candidate.jobName);
    if (!def) {
      await tx
        .update(jobs)
        .set({
          status: "failed",
          lastError: `Unknown job: ${candidate.jobName}`,
          finishedAt: now,
          updatedAt: now,
        })
        .where(eq(jobs.id, candidate.id));
      return null;
    }

    if (def.concurrency) {
      const keyValue = def.concurrency.key
        ? String(
            (candidate.payload as Record<string, unknown> | null)?.[
              def.concurrency.key
            ] ?? "",
          )
        : "";
      const lockName = `requo_job_concurrency:${def.id}:${keyValue}`;
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${lockName}))`);
      const conditions = [
        eq(jobs.status, "running"),
        eq(jobs.jobName, candidate.jobName),
      ];
      if (def.concurrency.key) {
        conditions.push(
          sql`(${jobs.payload} ->> ${def.concurrency.key}) = ${keyValue}`,
        );
      }
      const [running] = await tx
        .select({ value: count() })
        .from(jobs)
        .where(and(...conditions));
      if (Number(running?.value ?? 0) >= def.concurrency.limit) {
        return null;
      }
    }

    const [claimed] = await tx
      .update(jobs)
      .set({
        status: "running",
        attempts: sql`${jobs.attempts} + 1`,
        lockedAt: now,
        lockedBy: workerId,
        startedAt: now,
        updatedAt: now,
      })
      .where(eq(jobs.id, candidate.id))
      .returning();
    return claimed ?? null;
  });
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.slice(0, 4000);
}

export function retryDelayMs(attempts: number): number {
  const exponent = Math.max(0, attempts - 1);
  return Math.min(60 * 60 * 1000, 30 * 1000 * 2 ** exponent);
}

/** Execute one due pending job, recording success or scheduling retries. */
export async function runNextJob(
  workerId = "worker",
  now: Date = new Date(),
): Promise<ClaimedJob | null> {
  const job = await claimNextJob(now, workerId);
  if (!job) return null;

  try {
    await runJobHandler(job.jobName, job.payload, {
      runStep: (_id, fn) => fn(),
    });
    await db
      .update(jobs)
      .set({
        status: "succeeded",
        finishedAt: new Date(),
        lockedAt: null,
        lockedBy: null,
        lastError: null,
        updatedAt: new Date(),
      })
      .where(eq(jobs.id, job.id));
  } catch (error) {
    const finishedAt = new Date();
    if (job.attempts >= job.maxAttempts) {
      await db
        .update(jobs)
        .set({
          status: "failed",
          lastError: errorMessage(error),
          finishedAt,
          lockedAt: null,
          lockedBy: null,
          updatedAt: finishedAt,
        })
        .where(eq(jobs.id, job.id));
    } else {
      await db
        .update(jobs)
        .set({
          status: "pending",
          runAt: new Date(finishedAt.getTime() + retryDelayMs(job.attempts)),
          lastError: errorMessage(error),
          lockedAt: null,
          lockedBy: null,
          updatedAt: finishedAt,
        })
        .where(eq(jobs.id, job.id));
    }
  }
  return job;
}

/** Requeue jobs stranded in `running` by a crashed worker; fail exhausted ones. */
export async function recoverStaleJobs(
  now: Date = new Date(),
  staleMs: number = STALE_JOB_MS,
): Promise<number> {
  const cutoff = new Date(now.getTime() - staleMs);
  const stale = await db
    .select({ id: jobs.id, attempts: jobs.attempts, maxAttempts: jobs.maxAttempts })
    .from(jobs)
    .where(and(eq(jobs.status, "running"), lt(jobs.lockedAt, cutoff)));

  for (const row of stale) {
    if (row.attempts >= row.maxAttempts) {
      await db
        .update(jobs)
        .set({
          status: "failed",
          lastError: "Worker stopped before the job completed.",
          finishedAt: now,
          lockedAt: null,
          lockedBy: null,
          updatedAt: now,
        })
        .where(eq(jobs.id, row.id));
    } else {
      await db
        .update(jobs)
        .set({
          status: "pending",
          runAt: now,
          lastError: "Worker stopped before the job completed; retrying.",
          lockedAt: null,
          lockedBy: null,
          updatedAt: now,
        })
        .where(eq(jobs.id, row.id));
    }
  }
  return stale.length;
}
