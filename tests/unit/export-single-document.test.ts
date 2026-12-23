import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  isCloudDeployment: vi.fn(() => true),
  assertBusinessActionRateLimit: vi.fn(async () => true),
  renderPng: vi.fn(async () => Buffer.from([1, 2, 3])),
  renderPdf: vi.fn(async () => Buffer.from("%PDF")),
  createPdfFromPng: vi.fn(async () => new Uint8Array([9, 9])),
  getEffectivePlanForBusiness: vi.fn(async () => "pro"),
  getBusinessRequestContextForSlug: vi.fn(),
  hasFeatureAccess: vi.fn(() => true),
}));

vi.mock("@/lib/deployment", () => ({
  isCloudDeployment: mocks.isCloudDeployment,
}));
vi.mock("@/lib/public-action-rate-limit", () => ({
  assertBusinessActionRateLimit: mocks.assertBusinessActionRateLimit,
}));
vi.mock("@/lib/pdf/html-to-image", () => ({
  renderHtmlPageElementToPng: mocks.renderPng,
  renderHtmlPageElementToPdf: mocks.renderPdf,
}));
vi.mock("@/lib/pdf/png-to-pdf", () => ({
  createPdfFromPng: mocks.createPdfFromPng,
}));
vi.mock("@/lib/billing/subscription-service", () => ({
  getEffectivePlanForBusiness: mocks.getEffectivePlanForBusiness,
}));
vi.mock("@/lib/db/business-access", () => ({
  getBusinessRequestContextForSlug: mocks.getBusinessRequestContextForSlug,
}));
vi.mock("@/lib/plans", () => ({
  hasFeatureAccess: mocks.hasFeatureAccess,
}));
vi.mock("@/lib/files", () => ({
  buildContentDisposition: (name: string) => `attachment; filename="${name}"`,
}));

import {
  DOCUMENT_EXPORT_DAILY_CAP,
  exportSingleDocument,
} from "@/lib/api/exports";
import {
  createExportUnavailableError,
  EXPORT_UNAVAILABLE_MESSAGE,
} from "@/lib/pdf/export-errors";

function baseInput(format = "pdf") {
  return {
    request: new Request(
      `https://app.test/api/business/acme/quotes/q1/export${format === "pdf" ? "" : `?format=${format}`}`,
    ),
    printUrl:
      "https://app.test/business/acme/print/quotes/q1?autoprint=0",
    businessId: "biz_1",
    pngFileName: "quote.png",
    pdfFileName: "quote.pdf",
    pdfTitle: "Q-0001 Website redesign",
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.isCloudDeployment.mockReturnValue(true);
  mocks.assertBusinessActionRateLimit.mockResolvedValue(true);
  mocks.renderPng.mockResolvedValue(Buffer.from([1, 2, 3]));
  mocks.renderPdf.mockResolvedValue(Buffer.from("%PDF"));
  mocks.createPdfFromPng.mockResolvedValue(new Uint8Array([9, 9]));
});

describe("exportSingleDocument", () => {
  it("renders PDF directly without the png-to-pdf fallback", async () => {
    const response = await exportSingleDocument(baseInput());

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="quote.pdf"',
    );
    expect(await response.text()).toBe("%PDF");
    expect(mocks.renderPdf).toHaveBeenCalledWith({
      url: "https://app.test/business/acme/print/quotes/q1?autoprint=0",
      cookieHeader: null,
      title: "Q-0001 Website redesign",
    });
    expect(mocks.renderPng).not.toHaveBeenCalled();
    expect(mocks.createPdfFromPng).not.toHaveBeenCalled();
    expect(mocks.assertBusinessActionRateLimit).toHaveBeenCalledWith({
      action: "document-export",
      scope: "document-export:biz_1",
      limit: DOCUMENT_EXPORT_DAILY_CAP,
      windowMs: 24 * 60 * 60 * 1000,
    });
  });

  it("still renders PNG through the browser renderer when requested", async () => {
    const response = await exportSingleDocument(baseInput("png"));

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(mocks.renderPng).toHaveBeenCalledWith({
      url: "https://app.test/business/acme/print/quotes/q1?autoprint=0",
      selector: "[data-export-document]",
      cookieHeader: null,
    });
    expect(mocks.renderPdf).not.toHaveBeenCalled();
  });

  it("returns a 429 with the print fallback when the daily cap is reached", async () => {
    mocks.assertBusinessActionRateLimit.mockResolvedValue(false);

    const response = await exportSingleDocument(baseInput());

    expect(response.status).toBe(429);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      code: "EXPORT_DAILY_LIMIT",
      error: `Daily export limit reached (${DOCUMENT_EXPORT_DAILY_CAP} exports per 24 hours). Use your browser's print dialog from the print view instead.`,
      printUrl: "/business/acme/print/quotes/q1?autoprint=0",
    });
    expect(mocks.renderPdf).not.toHaveBeenCalled();
    expect(mocks.renderPng).not.toHaveBeenCalled();
  });

  it("returns a printable 503 when no browser renderer is configured", async () => {
    mocks.renderPdf.mockRejectedValue(
      createExportUnavailableError(new Error("connect ECONNREFUSED")),
    );

    const response = await exportSingleDocument(baseInput());

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      code: "EXPORT_UNAVAILABLE",
      error: EXPORT_UNAVAILABLE_MESSAGE,
      printUrl: "/business/acme/print/quotes/q1?autoprint=0",
    });
  });

  it("does not apply the cloud export cap on self-hosted deployments", async () => {
    mocks.isCloudDeployment.mockReturnValue(false);
    mocks.assertBusinessActionRateLimit.mockResolvedValue(false);

    const response = await exportSingleDocument(baseInput());

    expect(response.status).toBe(200);
    expect(mocks.assertBusinessActionRateLimit).not.toHaveBeenCalled();
    expect(mocks.renderPdf).toHaveBeenCalled();
  });
});
