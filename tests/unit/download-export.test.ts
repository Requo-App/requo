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

  it("offers the print view when the daily export cap is reached", async () => {
    const printUrl = "/business/acme/print/quotes/q1?autoprint=0";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 429,
        headers: { get: () => null },
        json: async () => ({
          code: "EXPORT_DAILY_LIMIT",
          error: "Daily export limit reached (25 exports per 24 hours).",
          printUrl,
        }),
      })),
    );
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    await downloadExport("/api/business/acme/quotes/q1/export");

    expect(toastError).toHaveBeenCalledTimes(1);
    const [title, options] = toastError.mock.calls[0] as [
      string,
      {
        description: string;
        actions: Array<{ label: string; onClick: () => void }>;
      },
    ];
    expect(title).toBe("Daily export limit reached");
    expect(options.description).toContain("Daily export limit reached (25");
    expect(options.actions[0].label).toBe("Print instead");
    options.actions[0].onClick();
    expect(openSpy).toHaveBeenCalledWith(printUrl, "_blank", "noopener");
  });

  it("offers the print view when no browser renderer is configured", async () => {
    const printUrl = "/business/acme/print/quotes/q1?autoprint=0";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 503,
        headers: { get: () => null },
        json: async () => ({
          code: "EXPORT_UNAVAILABLE",
          error: "Document export is not available on this server.",
          printUrl,
        }),
      })),
    );
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    await downloadExport("/api/business/acme/quotes/q1/export");

    expect(toastError).toHaveBeenCalledTimes(1);
    const [title, options] = toastError.mock.calls[0] as [
      string,
      {
        description: string;
        actions: Array<{ label: string; onClick: () => void }>;
      },
    ];
    expect(title).toBe("Export unavailable");
    expect(options.description).toContain("not available");
    expect(options.actions[0].label).toBe("Print instead");
    options.actions[0].onClick();
    expect(openSpy).toHaveBeenCalledWith(printUrl, "_blank", "noopener");
  });

  it("does not open an untrusted print fallback URL", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 429,
        headers: { get: () => null },
        json: async () => ({
          code: "EXPORT_DAILY_LIMIT",
          error: "Daily export limit reached.",
          printUrl: "//evil.example/print",
        }),
      })),
    );
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    await downloadExport("/api/business/acme/quotes/q1/export");

    expect(toastError).toHaveBeenCalledWith("Could not export. Please try again.");
    expect(openSpy).not.toHaveBeenCalled();
  });
});
