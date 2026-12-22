// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const toastError = vi.hoisted(() => vi.fn());

vi.mock("@/components/shared/notify", () => ({
  toast: { error: toastError, success: vi.fn() },
}));

import { downloadExport } from "@/components/shared/download-export";

function mockResponse(ok: boolean, headers: Record<string, string> = {}) {
  return {
    ok,
    status: ok ? 200 : 500,
    blob: async () => new Blob(["export"], { type: "application/pdf" }),
    headers: {
      get: (name: string) =>
        headers[name.toLowerCase()] ?? null,
    },
  };
}

describe("downloadExport", () => {
  const createObjectURL = vi.fn(() => "blob:mock-url");
  const revokeObjectURL = vi.fn();

  beforeEach(() => {
    toastError.mockClear();
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL,
      revokeObjectURL,
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("downloads the blob on success without an error toast", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        mockResponse(true, {
          "content-disposition": 'attachment; filename="q-0001.pdf"',
        }),
      ),
    );

    await downloadExport("/api/business/acme/quotes/q1/export");

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();
  });

  it("toasts instead of navigating when the export route fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => mockResponse(false)),
    );

    await downloadExport("/api/business/acme/quotes/q1/export");

    expect(createObjectURL).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      "Could not export. Please try again.",
    );
  });
});
