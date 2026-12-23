import "server-only";

/**
 * Inngest runs each `step.run` as its own Worker request, so a single step
 * gets the free plan's 10 ms CPU and 50 external-request limits. Jobs that
 * send email or call AI providers process at most `JOB_STEP_MAX_SENDS` items
 * per step and continue in additional steps while work remains.
 *
 * A job returns `nextCursor: null` when nothing is left, which ends the loop
 * without spending extra steps when nothing is due. Completed steps are
 * memoized by Inngest, so a run that stops halfway resumes from the next step
 * without repeating the sends from earlier steps.
 */
export const JOB_STEP_MAX_SENDS = 40;
export const JOB_STEP_MAX_STEPS = 25;

export type JobStepResult = {
  nextCursor: string | null;
};

export async function runBatchedJobSteps<TResult extends JobStepResult>(
  runStep: (id: string, run: () => Promise<TResult>) => Promise<TResult>,
  stepName: string,
  run: (cursor: string | null) => Promise<TResult>,
): Promise<TResult[]> {
  const results: TResult[] = [];
  let cursor: string | null = null;

  for (let index = 0; index < JOB_STEP_MAX_STEPS; index++) {
    const result = await runStep(`${stepName}-${index}`, () => run(cursor));
    results.push(result);

    if (!result.nextCursor) break;

    cursor = result.nextCursor;
  }

  return results;
}
