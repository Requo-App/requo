import { createHash } from "node:crypto";

import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq, inArray } from "drizzle-orm";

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

const testIp = "203.0.113.20";
const testUserAgent = "scope-test/1";

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => ({
    get: (name: string) => (name === "user-agent" ? testUserAgent : testIp),
  })),
}));

vi.mock("@/features/approvals/queries", () => ({
  getApprovalByCustomerToken: vi.fn(async (token: string) =>
    token.trim() === "artifact-shared"
      ? { approval: { artifactId: "artifact_ref" }, chain: { id: "chain_ref" } }
      : null,
  ),
  getApprovalArtifactForTokenView: vi.fn(async () => ({
    storagePath: "approvals/business/file.pdf",
  })),
}));

vi.mock("@/features/approvals/artifacts", () => ({
  getApprovalArtifactContent: vi.fn(async () => ({
    body: new Uint8Array([1, 2, 3]),
    contentType: "application/pdf",
  })),
}));

import { GET as getApprovalArtifact } from "@/app/api/approvals/[token]/artifact/route";
import { assertApprovalDecisionRateLimit } from "@/features/approvals/mutations";
import { publicActionEvents } from "@/lib/db/schema";
import { hashOpaqueToken } from "@/lib/security/tokens";
import { closeTestDb, testDb } from "@/tests/support/db";

const rateLimitActions = ["approval-respond", "approval-artifact-view"] as const;

function expectedKey(scope: string) {
  const fingerprint = createHash("sha256")
    .update(`${scope}:${testIp}:${testUserAgent}`)
    .digest("hex");
  return fingerprint;
}

async function eventsForAction(action: (typeof rateLimitActions)[number]) {
  return testDb
    .select({ key: publicActionEvents.key })
    .from(publicActionEvents)
    .where(eq(publicActionEvents.action, action));
}

describe("approval rate-limit scopes", () => {
  beforeEach(async () => {
    await testDb
      .delete(publicActionEvents)
      .where(inArray(publicActionEvents.action, [...rateLimitActions]));
  });

  afterAll(async () => {
    await testDb
      .delete(publicActionEvents)
      .where(inArray(publicActionEvents.action, [...rateLimitActions]));
    await closeTestDb();
  });

  it("hashes the trimmed approval token into the decision rate-limit scope", async () => {
    await expect(assertApprovalDecisionRateLimit("  decision-token-shared  ")).resolves.toBe(true);
    await expect(assertApprovalDecisionRateLimit("decision-token-shared")).resolves.toBe(true);

    const rows = await eventsForAction("approval-respond");
    const key = expectedKey(`approval:${hashOpaqueToken("decision-token-shared")}`);

    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.key === key)).toBe(true);
  });

  it("keeps approval tokens that share a short prefix in separate rate-limit buckets", async () => {
    await assertApprovalDecisionRateLimit("prefix12-alpha");
    await assertApprovalDecisionRateLimit("prefix12-bravo");

    const rows = await eventsForAction("approval-respond");
    const keys = new Set(rows.map((row) => row.key));

    expect(keys).toEqual(
      new Set([
        expectedKey(`approval:${hashOpaqueToken("prefix12-alpha")}`),
        expectedKey(`approval:${hashOpaqueToken("prefix12-bravo")}`),
      ]),
    );
  });

  it("hashes the trimmed artifact token into the artifact rate-limit scope", async () => {
    const response = await getApprovalArtifact(
      new Request("http://localhost/api/approvals/artifact-shared/artifact"),
      { params: Promise.resolve({ token: "  artifact-shared  " }) },
    );

    expect(response.status).toBe(200);

    const rows = await testDb
      .select({ key: publicActionEvents.key })
      .from(publicActionEvents)
      .where(
        and(
          eq(publicActionEvents.action, "approval-artifact-view"),
          eq(
            publicActionEvents.key,
            expectedKey(`approval-artifact:${hashOpaqueToken("artifact-shared")}`),
          ),
        ),
      );

    expect(rows).toHaveLength(1);
  });
});
