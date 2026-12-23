import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

vi.mock("@/lib/db/client", async () => {
  const { testDb } = await import("../support/db");
  return { db: testDb };
});

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));

import { jobs, jobSchedules } from "@/lib/db/schema";
import { getCronJobs, jobCatalog } from "@/lib/jobs/catalog";
import {
  claimNextJob,
  enqueueDueJobs,
  recoverStaleJobs,
  runNextJob,
} from "@/lib/jobs/postgres-worker";
import { jobs as registeredJobs } from "@/lib/jobs/registry";

import { closeTestDb, testDb } from "@/tests/support/db";
import { newEntityId } from "@/lib/ids";

const now = new Date("2026-01-01T00:00:00.000Z");

async function clearQueue() {
  await testDb.delete(jobs);
  await testDb.delete(jobSchedules);
}

async function insertJob(overrides: Partial<typeof jobs.$inferInsert> = {}) {
  const id = overrides.id ?? newEntityId();
  await testDb.insert(jobs).values({
    id,
    jobName: "cron-knowledge-pending-recovery",
    payload: {},
    status: "pending",
    runAt: new Date(now.getTime() - 1000),
    attempts: 0,
    maxAttempts: 2,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
  return id;
}

describe("built-in PostgreSQL jobs worker", () => {
  beforeEach(async () => {
    await clearQueue();
  });

  afterAll(async () => {
    await clearQueue();
    await closeTestDb();
  });

  it("registers one handler for every catalog entry", () => {
    expect(registeredJobs.map((job) => job.id)).toEqual(
      jobCatalog.map((job) => job.id),
    );
    expect(new Set(registeredJobs.map((job) => job.id)).size).toBe(
      registeredJobs.length,
    );
    expect(getCronJobs().length).toBeGreaterThan(0);
  });

  it("seeds cron schedules and enqueues each due schedule once", async () => {
    expect(await enqueueDueJobs(now)).toBe(0);
    const schedules = await testDb.select().from(jobSchedules);
    expect(schedules.length).toBe(getCronJobs().length);

    // Make one schedule due immediately.
    await testDb
      .update(jobSchedules)
      .set({ nextRunAt: new Date("2026-01-01T00:00:00.000Z") })
      .where(eq(jobSchedules.jobName, "cron-knowledge-pending-recovery"));

    const tick = new Date("2026-01-01T00:00:05.000Z");
    expect(await enqueueDueJobs(tick)).toBe(1);
    expect(await enqueueDueJobs(tick)).toBe(0);

    const queued = await testDb.select().from(jobs);
    expect(queued).toHaveLength(1);
    expect(queued[0].jobName).toBe("cron-knowledge-pending-recovery");
    expect(queued[0].status).toBe("pending");

    const [schedule] = await testDb
      .select()
      .from(jobSchedules)
      .where(eq(jobSchedules.jobName, "cron-knowledge-pending-recovery"));
    expect(schedule.nextRunAt.toISOString()).toBe("2026-01-01T00:10:00.000Z");
  });

  it("claims and completes a job, recording attempts and finish time", async () => {
    const id = await insertJob();

    const ran = await runNextJob("worker-test", now);

    expect(ran?.id).toBe(id);
    const [row] = await testDb.select().from(jobs).where(eq(jobs.id, id));
    expect(row.status).toBe("succeeded");
    expect(row.attempts).toBe(1);
    expect(row.finishedAt).not.toBeNull();
    expect(row.lockedBy).toBeNull();
    expect(row.lastError).toBeNull();
  });

  it("retries a failed job with backoff and marks it failed after max attempts", async () => {
    const id = await insertJob({
      jobName: "push-inquiry-received",
      payload: { recipients: [{}] },
      maxAttempts: 2,
    });

    await runNextJob("worker-test", now);
    let [row] = await testDb.select().from(jobs).where(eq(jobs.id, id));
    expect(row.status).toBe("pending");
    expect(row.attempts).toBe(1);
    expect(row.lastError).toBeTruthy();
    expect(row.runAt.getTime()).toBeGreaterThan(now.getTime());

    await testDb
      .update(jobs)
      .set({ runAt: new Date(now.getTime() - 1000) })
      .where(eq(jobs.id, id));

    await runNextJob("worker-test", new Date(now.getTime() + 60_000));
    [row] = await testDb.select().from(jobs).where(eq(jobs.id, id));
    expect(row.status).toBe("failed");
    expect(row.attempts).toBe(2);
    expect(row.finishedAt).not.toBeNull();
    expect(row.lastError).toBeTruthy();
  });

  it("recovers stale running jobs and fails exhausted ones", async () => {
    const retryId = await insertJob({
      status: "running",
      attempts: 1,
      maxAttempts: 2,
      lockedAt: new Date(now.getTime() - 20 * 60 * 1000),
      lockedBy: "dead-worker",
    });
    const exhaustedId = await insertJob({
      status: "running",
      attempts: 2,
      maxAttempts: 2,
      lockedAt: new Date(now.getTime() - 20 * 60 * 1000),
      lockedBy: "dead-worker",
    });

    expect(await recoverStaleJobs(now, 10 * 60 * 1000)).toBe(2);

    const [retryRow] = await testDb
      .select()
      .from(jobs)
      .where(eq(jobs.id, retryId));
    expect(retryRow.status).toBe("pending");
    expect(retryRow.lockedBy).toBeNull();

    const [failedRow] = await testDb
      .select()
      .from(jobs)
      .where(eq(jobs.id, exhaustedId));
    expect(failedRow.status).toBe("failed");
    expect(failedRow.finishedAt).not.toBeNull();
  });

  it("respects per-job concurrency limits before claiming", async () => {
    await insertJob({
      jobName: "cron-analytics-rollup",
      status: "running",
      attempts: 1,
      lockedAt: now,
      lockedBy: "other-worker",
    });
    const pendingId = await insertJob({
      jobName: "cron-analytics-rollup",
      runAt: new Date(now.getTime() + 1000),
    });

    await expect(claimNextJob(now, "worker-test")).resolves.toBeNull();

    await testDb.delete(jobs).where(eq(jobs.status, "running"));
    const claimed = await claimNextJob(
      new Date(now.getTime() + 2000),
      "worker-test",
    );
    expect(claimed?.id).toBe(pendingId);
  });
});
