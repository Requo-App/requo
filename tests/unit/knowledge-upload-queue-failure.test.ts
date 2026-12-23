import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  put: vi.fn(),
  delete: vi.fn(),
  createKnowledgeFileRow: vi.fn(),
  deleteKnowledgeFileRow: vi.fn(),
  enqueueEvent: vi.fn(),
  enqueueJob: vi.fn(),
  getJobsDriver: vi.fn(),
  invalidateKnowledgeCache: vi.fn(),
}));

vi.mock("@/lib/db/business-access", () => ({
  getBusinessActionContext: vi.fn(async () => ({
    ok: true,
    businessContext: {
      business: { id: "biz_1", plan: "business" },
      membership: { role: "owner" },
      user: { id: "user_1" },
    },
  })),
}));

vi.mock("@/lib/plans", () => ({
  hasFeatureAccess: vi.fn(() => true),
}));

vi.mock("@/lib/plans/usage-limits", () => ({
  getUsageLimit: vi.fn(() => null),
}));

vi.mock("@/lib/storage", () => ({
  getObjectStorage: vi.fn(() => ({
    put: mocks.put,
    delete: mocks.delete,
  })),
}));

vi.mock("@/features/knowledge/queries", () => ({
  countBusinessKnowledgeSources: vi.fn(async () => 0),
  createKnowledgeFileRow: mocks.createKnowledgeFileRow,
  deleteKnowledgeFileRow: mocks.deleteKnowledgeFileRow,
  getKnowledgeFileIdForBusiness: vi.fn(),
  runKnowledgeFileTransaction: vi.fn(async (callback: (tx: unknown) => Promise<void>) =>
    callback({}),
  ),
}));

vi.mock("@/features/knowledge/processing", () => ({
  processKnowledgeFile: vi.fn(),
  deleteKnowledgeFileForBusiness: vi.fn(),
  KNOWLEDGE_FILES_BUCKET: "knowledge-files",
}));

vi.mock("@/lib/deployment", () => ({
  getJobsDriver: mocks.getJobsDriver,
}));

vi.mock("@/lib/jobs/queue", () => ({
  enqueueEvent: mocks.enqueueEvent,
  enqueueJob: mocks.enqueueJob,
}));

vi.mock("@/features/knowledge/actions-shared", () => ({
  invalidateKnowledgeCache: mocks.invalidateKnowledgeCache,
}));

import { uploadKnowledgeFileAction } from "@/features/knowledge/actions-files";

function buildFormData() {
  const formData = new FormData();
  formData.set(
    "file",
    new File(["hello knowledge"], "notes.txt", { type: "text/plain" }),
  );
  return formData;
}

describe("knowledge upload queue failure", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.put.mockResolvedValue(undefined);
    mocks.delete.mockResolvedValue(undefined);
    mocks.createKnowledgeFileRow.mockResolvedValue(undefined);
    mocks.getJobsDriver.mockReturnValue("inngest");
  });

  it("keeps the stored file row pending when the Inngest event send fails", async () => {
    mocks.enqueueEvent.mockRejectedValue(new Error("Inngest unreachable"));

    const result = await uploadKnowledgeFileAction(
      "acme",
      {},
      buildFormData(),
    );

    expect(result.error).toBeUndefined();
    expect(result.success).toMatch(/retry shortly/i);
    expect(mocks.put).toHaveBeenCalledTimes(1);
    expect(mocks.createKnowledgeFileRow).toHaveBeenCalledTimes(1);
    expect(mocks.enqueueEvent).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        businessId: "biz_1",
        fileId: expect.any(String),
      }),
    );
    expect(mocks.delete).not.toHaveBeenCalled();
    expect(mocks.deleteKnowledgeFileRow).not.toHaveBeenCalled();
  });

  it("queues the job in the same transaction for the PostgreSQL driver", async () => {
    mocks.getJobsDriver.mockReturnValue("postgres");
    mocks.enqueueJob.mockResolvedValue(undefined);

    const result = await uploadKnowledgeFileAction(
      "acme",
      {},
      buildFormData(),
    );

    expect(result.error).toBeUndefined();
    expect(mocks.enqueueJob).toHaveBeenCalledWith(
      "knowledge-file-uploaded",
      expect.objectContaining({ businessId: "biz_1" }),
      expect.objectContaining({ tx: expect.any(Object) }),
    );
    expect(mocks.enqueueEvent).not.toHaveBeenCalled();
  });
});
