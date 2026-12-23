import { describe, expect, it } from "vitest";

import {
  JOB_STEP_MAX_STEPS,
  runBatchedJobSteps,
  type JobStepResult,
} from "@/lib/inngest/job-steps";

type StepResult = JobStepResult & { processed: string[] };

function memoizedRunner() {
  const completed = new Map<string, StepResult>();
  let failOnceOn: string | null = null;

  const runStep = async (
    id: string,
    run: () => Promise<StepResult>,
  ): Promise<StepResult> => {
    const existing = completed.get(id);
    if (existing) return existing;

    if (failOnceOn === id) {
      failOnceOn = null;
      throw new Error("worker stopped");
    }

    const result = await run();
    completed.set(id, result);
    return result;
  };

  return {
    runStep,
    failNext: (id: string) => {
      failOnceOn = id;
    },
    completed,
  };
}

describe("runBatchedJobSteps", () => {
  it("continues with the returned cursor and stops when nothing is left", async () => {
    const pages: Record<string, { next: string | null; items: string[] }> = {
      start: { next: "b", items: ["a"] },
      b: { next: null, items: ["c"] },
    };
    const seen: Array<string | null> = [];

    const results = await runBatchedJobSteps<StepResult>(
      async (_id, run) => run(),
      "job",
      async (cursor) => {
        seen.push(cursor);
        const page = pages[cursor ?? "start"]!;
        return { processed: page.items, nextCursor: page.next };
      },
    );

    expect(seen).toEqual([null, "b"]);
    expect(results.map((r) => r.processed)).toEqual([["a"], ["c"]]);
  });

  it("runs one step when nothing is due", async () => {
    let calls = 0;

    const results = await runBatchedJobSteps(
      async (_id, run) => run(),
      "job",
      async () => {
        calls++;
        return { processed: [], nextCursor: null };
      },
    );

    expect(calls).toBe(1);
    expect(results).toHaveLength(1);
  });

  it("resumes after a stopped worker without resending completed steps", async () => {
    const sent: string[] = [];
    const runner = memoizedRunner();

    const job = async (cursor: string | null): Promise<StepResult> => {
      const pages: Record<string, string[]> = {
        start: ["a", "b"],
        b: ["c", "d"],
        d: ["e"],
      };
      const items = pages[cursor ?? "start"] ?? [];
      sent.push(...items);
      const next = items.length === 0 ? null : items[items.length - 1]!;
      return {
        processed: items,
        nextCursor: next === "e" ? null : next,
      };
    };

    runner.failNext("job-1");

    await expect(
      runBatchedJobSteps(runner.runStep, "job", job),
    ).rejects.toThrow("worker stopped");

    // Nothing restarts step 0 (already memoized); step 1 reruns from its cursor.
    sent.length = 0;

    const results = await runBatchedJobSteps<StepResult>(
      runner.runStep,
      "job",
      job,
    );

    expect(sent).toEqual(["c", "d", "e"]);
    expect(results.map((r) => r.processed)).toEqual([["a", "b"], ["c", "d"], ["e"]]);
  });

  it("caps the number of steps per run", async () => {
    let calls = 0;

    await runBatchedJobSteps(
      async (_id, run) => run(),
      "job",
      async () => {
        calls++;
        return { processed: [], nextCursor: "always-more" };
      },
    );

    expect(calls).toBe(JOB_STEP_MAX_STEPS);
  });
});
