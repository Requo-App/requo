import "server-only";

import postgres from "postgres";

import { getDatabaseConnectionOptions } from "@/lib/db/connection-options";
import {
  getJobsDriver,
  isJobsWorkerInAppEnabled,
  isSelfHostedDeployment,
} from "@/lib/deployment";
import { env } from "@/lib/env";
import { enqueueDueJobs, recoverStaleJobs, runNextJob } from "./postgres-worker";

const globalState = globalThis as unknown as {
  __requoJobsWorkerStop?: () => Promise<void>;
};

export function shouldStartJobsWorker(): boolean {
  return (
    isSelfHostedDeployment() &&
    getJobsDriver() === "postgres" &&
    isJobsWorkerInAppEnabled() &&
    process.env.NEXT_PHASE !== "phase-production-build"
  );
}

export async function startJobsWorkerIfEnabled(): Promise<void> {
  if (!shouldStartJobsWorker() || globalState.__requoJobsWorkerStop) return;

  const workerId = `requo-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
  let stopped = false;
  let hasScheduleLock = false;
  let lastRecoveryAt = 0;
  let timer: ReturnType<typeof setInterval> | null = null;

  // Dedicated session connection holds the scheduler advisory lock so only one
  // app/worker instance enqueues cron schedules. PostgreSQL releases it if the
  // process dies.
  const lockClient = postgres(env.DATABASE_URL, {
    ...getDatabaseConnectionOptions(env.DATABASE_URL),
    max: 1,
  });

  const acquireScheduleLock = async () => {
    if (hasScheduleLock) return;
    const rows = await lockClient<{ locked: boolean }[]>`
      select pg_try_advisory_lock(hashtext('requo_jobs_scheduler')) as locked
    `;
    hasScheduleLock = Boolean(rows[0]?.locked);
  };

  const tick = async () => {
    if (stopped) return;
    try {
      await acquireScheduleLock();
      if (hasScheduleLock) await enqueueDueJobs();
      if (Date.now() - lastRecoveryAt > 60_000) {
        await recoverStaleJobs();
        lastRecoveryAt = Date.now();
      }
      for (let i = 0; i < 10 && !stopped; i++) {
        const ran = await runNextJob(workerId);
        if (!ran) break;
      }
    } catch (error) {
      console.error("[jobs] PostgreSQL worker tick failed.", error);
    }
  };

  const stop = async () => {
    if (stopped) return;
    stopped = true;
    if (timer) clearInterval(timer);
    try {
      if (hasScheduleLock) {
        await lockClient`select pg_advisory_unlock(hashtext('requo_jobs_scheduler'))`;
      }
    } catch {
      // Connection close also releases the session lock.
    }
    try {
      await lockClient.end({ timeout: 2 });
    } catch {
      // Ignore shutdown errors.
    }
    globalState.__requoJobsWorkerStop = undefined;
  };

  globalState.__requoJobsWorkerStop = stop;
  timer = setInterval(() => void tick(), 2000);
  timer.unref?.();
  process.once("SIGTERM", () => void stop());
  process.once("SIGINT", () => void stop());
  void tick();
}
