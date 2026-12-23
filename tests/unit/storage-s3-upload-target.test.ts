import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  env: {
    S3_ACCESS_KEY_ID: "test-access-key",
    S3_BUCKET: "test-bucket",
    S3_ENDPOINT: "https://acc.r2.cloudflarestorage.com",
    S3_FORCE_PATH_STYLE: undefined,
    S3_PREFIX: "requo",
    S3_REGION: "auto",
    S3_SECRET_ACCESS_KEY: "test-secret-key",
  },
}));

import { S3ObjectStorage } from "@/lib/storage/s3";

describe("S3 upload targets", () => {
  it("returns a presigned PUT bound to the exact content length", async () => {
    const target = await new S3ObjectStorage().createUploadTarget({
      bucket: "inquiry-attachments",
      contentType: "application/pdf",
      contentLength: 1234,
      expiresInSeconds: 600,
      maxBytes: 25 * 1024 * 1024,
      path: "uploads/upload-1/plan.pdf",
    });

    expect(target.method).toBe("PUT");
    expect(target.headers).toEqual({ "content-type": "application/pdf" });

    const url = new URL(target.url);
    expect(url.hostname).toBe("test-bucket.acc.r2.cloudflarestorage.com");
    expect(url.pathname).toBe(
      "/requo/inquiry-attachments/uploads/upload-1/plan.pdf",
    );
    expect(url.searchParams.get("X-Amz-Expires")).toBe("600");

    const signedHeaders = (
      url.searchParams.get("X-Amz-SignedHeaders") ?? ""
    ).split(";");
    expect(signedHeaders).toEqual(
      expect.arrayContaining(["content-length", "content-type", "host"]),
    );
    expect(url.searchParams.get("X-Amz-Signature")).toBeTruthy();
    expect(
      [...url.searchParams.keys()].filter((key) =>
        key.toLowerCase().includes("checksum"),
      ),
    ).toEqual([]);
  });

  it("rejects content lengths outside the upload limit", async () => {
    const storage = new S3ObjectStorage();
    const base = {
      bucket: "inquiry-attachments" as const,
      contentType: "application/pdf",
      expiresInSeconds: 600,
      maxBytes: 100,
      path: "uploads/upload-1/plan.pdf",
    };

    await expect(
      storage.createUploadTarget({ ...base, contentLength: 101 }),
    ).rejects.toThrow("Invalid upload content length.");
    await expect(
      storage.createUploadTarget({ ...base, contentLength: 0 }),
    ).rejects.toThrow("Invalid upload content length.");
    await expect(
      storage.createUploadTarget({ ...base, contentLength: 1.5 }),
    ).rejects.toThrow("Invalid upload content length.");
  });
});
