import type { JobContext, JobHandler } from "../types";

type LegacyArgs = {
  event: { data: unknown };
  step: {
    run: <T>(id: string, fn: () => Promise<T>) => Promise<T>;
  };
};

/** Adapts a former Inngest handler to the driver-neutral job handler contract. */
export function defineJobHandler<TConfig>(
  _config: TConfig,
  handler: (args: LegacyArgs) => Promise<unknown>,
): JobHandler {
  return (payload, ctx) =>
    handler({
      event: { data: payload },
      step: { run: (id, fn) => ctx.runStep(id, fn) },
    });
}
