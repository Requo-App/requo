import "server-only";

import { inngest } from "@/lib/inngest/client";
import { jobs } from "./registry";

/** Cloud driver: expose the shared registry through the existing Inngest route. */
export const inngestFunctions = jobs.map((job) => {
  const config: Record<string, unknown> = {
    id: job.id,
    name: job.name,
    triggers: [job.schedule ? { cron: job.schedule } : { event: job.event }],
    retries: job.retries,
  };
  if (job.concurrency) {
    config.concurrency = {
      limit: job.concurrency.limit,
      ...(job.concurrency.key
        ? { key: `event.data.${job.concurrency.key}` }
        : {}),
    };
  }
  const handler = async ({
    event,
    step,
  }: {
    event: { data: unknown };
    step: { run: <T>(id: string, fn: () => Promise<T>) => Promise<T> };
  }) =>
    job.handler(event.data, {
      runStep: (id, fn) => step.run(id, fn),
    });
  return inngest.createFunction(config as never, handler as never);
});
