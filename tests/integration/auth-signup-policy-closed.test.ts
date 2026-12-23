import { like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { user } from "@/lib/db/schema";
import { testDb } from "@/tests/support/db";

const PREFIX = "auth_signup_policy_closed";

let evaluateSignupAdmission: typeof import("@/lib/auth/signup-policy").evaluateSignupAdmission;
let applySignupPolicy: typeof import("@/lib/auth/signup-policy").applySignupPolicy;

describe("closed signup policy", () => {
  beforeAll(async () => {
    vi.stubEnv("REQUO_DEPLOYMENT_MODE", "self-hosted");
    vi.stubEnv("REQUO_SIGNUP_MODE", "closed");
    vi.resetModules();

    ({ applySignupPolicy, evaluateSignupAdmission } =
      await import("@/lib/auth/signup-policy"));

    await testDb.insert(user).values({
      id: `${PREFIX}_seed`,
      name: "Closed Seed",
      email: `${PREFIX}_seed@example.com`,
    });
  });

  afterAll(async () => {
    await testDb.delete(user).where(like(user.email, `${PREFIX}%`));
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("denies new sign-ups in closed mode once an account exists", async () => {
    await expect(
      evaluateSignupAdmission({ email: `${PREFIX}_new@example.com` }),
    ).resolves.toEqual({ allowed: false, reason: "closed" });

    await expect(
      applySignupPolicy({ email: `${PREFIX}_new@example.com` }),
    ).rejects.toMatchObject({ body: { code: "SIGNUP_CLOSED" } });
  });
});
