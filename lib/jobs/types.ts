export type JobConcurrency = { limit: number; key?: "businessId" };

export type JobCatalogEntry = {
  id: string;
  name: string;
  schedule?: string;
  event?: string;
  retries: number;
  concurrency?: JobConcurrency;
};

export type JobContext = {
  runStep: <T>(id: string, fn: () => Promise<T>) => Promise<T>;
};

export type JobHandler = (payload: unknown, ctx: JobContext) => Promise<unknown>;

export type JobDefinition = JobCatalogEntry & { handler: JobHandler };
