import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("jobs driver selection", () => {
  it("defaults self-hosted installs to the built-in PostgreSQL worker", async () => {
    vi.stubEnv("REQUO_DEPLOYMENT_MODE", "self-hosted");
    vi.stubEnv("REQUO_JOBS_DRIVER", "");
    vi.stubEnv("REQUO_JOBS_WORKER_IN_APP", "");

    const { getJobsDriver, isJobsWorkerInAppEnabled } = await import(
      "@/lib/deployment"
    );

    expect(getJobsDriver()).toBe("postgres");
    expect(isJobsWorkerInAppEnabled()).toBe(true);
  });

  it("keeps Cloud on Inngest unless explicitly overridden", async () => {
    vi.stubEnv("REQUO_DEPLOYMENT_MODE", "cloud");
    vi.stubEnv("REQUO_JOBS_DRIVER", "");

    const envModule = await import("@/lib/deployment");
    expect(envModule.getJobsDriver()).toBe("inngest");

    vi.resetModules();
    vi.stubEnv("REQUO_JOBS_DRIVER", "postgres");
    const overridden = await import("@/lib/deployment");
    expect(overridden.getJobsDriver()).toBe("postgres");
  });

  it("honours explicit worker disable flags", async () => {
    vi.stubEnv("REQUO_DEPLOYMENT_MODE", "self-hosted");
    vi.stubEnv("REQUO_JOBS_WORKER_IN_APP", "0");

    const { isJobsWorkerInAppEnabled } = await import("@/lib/deployment");
    expect(isJobsWorkerInAppEnabled()).toBe(false);
  });
});
