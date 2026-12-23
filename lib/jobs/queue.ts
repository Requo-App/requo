import "server-only";

import { inngest } from "@/lib/inngest/client";
import { db } from "@/lib/db/client";
import { jobs } from "@/lib/db/schema";
import { getJobsDriver } from "@/lib/deployment";
import { newEntityId } from "@/lib/ids";
import {
  getJobCatalogEntry,
  getJobCatalogEntryByEvent,
} from "./catalog";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type EnqueueOptions = {
  /** Postgres driver only: insert the job in the caller's transaction. */
  tx?: Tx;
  runAt?: Date;
  maxAttempts?: number;
};

export type EventPayload = { name: string; data: unknown };

export async function enqueueJob(
  jobId: string,
  payload: unknown,
  options: EnqueueOptions = {},
): Promise<void> {
  const def = getJobCatalogEntry(jobId);
  if (!def) {
    throw new Error(`Unknown job: ${jobId}`);
  }

  if (getJobsDriver() === "postgres") {
    const executor = (options.tx ?? db) as typeof db;
    await executor.insert(jobs).values({
      id: newEntityId(),
      jobName: def.id,
      payload,
      runAt: options.runAt ?? new Date(),
      maxAttempts: options.maxAttempts ?? def.retries + 1,
    });
    return;
  }

  if (!def.event) {
    throw new Error(`Scheduled job ${jobId} cannot be enqueued directly on Inngest`);
  }
  await inngest.send({ name: def.event, data: payload } as never);
}

export async function enqueueEvent(
  eventName: string,
  payload: unknown,
  options: EnqueueOptions = {},
): Promise<void> {
  const def = getJobCatalogEntryByEvent(eventName);
  if (!def) {
    throw new Error(`Unknown job event: ${eventName}`);
  }
  await enqueueJob(def.id, payload, options);
}

export async function dispatchEventPayloads(
  events: EventPayload[],
  options: EnqueueOptions = {},
): Promise<void> {
  if (events.length === 0) return;
  if (getJobsDriver() === "postgres") {
    const executor = (options.tx ?? db) as typeof db;
    const values = events.map((event) => {
      const def = getJobCatalogEntryByEvent(event.name);
      if (!def) {
        throw new Error(`Unknown job event: ${event.name}`);
      }
      return {
        id: newEntityId(),
        jobName: def.id,
        payload: event.data,
        runAt: options.runAt ?? new Date(),
        maxAttempts: options.maxAttempts ?? def.retries + 1,
      };
    });
    await executor.insert(jobs).values(values);
    return;
  }
  await inngest.send(events as never);
}
