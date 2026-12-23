import "server-only";

import { NextResponse } from "next/server";

import { getEffectivePlanForBusiness } from "@/lib/billing/subscription-service";
import { buildCsv, formatDateForExportFileName, type CsvColumn } from "@/lib/csv";
import { getBusinessRequestContextForSlug } from "@/lib/db/business-access";
import { isCloudDeployment } from "@/lib/deployment";
import { buildContentDisposition } from "@/lib/files";
import { hasFeatureAccess } from "@/lib/plans";
import {
  isExportUnavailableError,
  EXPORT_UNAVAILABLE_CODE,
  EXPORT_UNAVAILABLE_MESSAGE,
} from "@/lib/pdf/export-errors";
import {
  renderHtmlPageElementToPdf,
  renderHtmlPageElementToPng,
} from "@/lib/pdf/html-to-image";
import { assertBusinessActionRateLimit } from "@/lib/public-action-rate-limit";
import { exportFormatSchema } from "@/lib/api/params";

/**
 * Cloud caps browser-rendered document exports per business to stay inside
 * the Browser Run free allowance. Self-hosted Node hosts use local Playwright
 * and are not capped.
 */
export const DOCUMENT_EXPORT_DAILY_CAP = 25;
const DOCUMENT_EXPORT_DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;

export type ExportRequestContext = Awaited<
  ReturnType<typeof getBusinessRequestContextForSlug>
>;

/**
 * Shared auth + entitlement gate for business CSV/PDF exports (was copy-pasted
 * across 7 routes: slug parse → slug context → exports entitlement check).
 * Returns the request context or an error Response.
 */
export async function requireExportContext(
  slug: string,
  feature: "exports" | "analyticsPerformance" = "exports",
): Promise<
  | {
      ok: true;
      requestContext: NonNullable<ExportRequestContext>;
      effectivePlan: Parameters<typeof hasFeatureAccess>[0];
    }
  | { ok: false; response: Response }
> {
  const requestContext = await getBusinessRequestContextForSlug(slug);
  if (!requestContext) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Not found." }, { status: 404 }),
    };
  }
  const effectivePlan = await getEffectivePlanForBusiness(
    requestContext.businessContext.business.id,
  );

  if (!hasFeatureAccess(effectivePlan, feature)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Upgrade to Pro to export data." },
        { status: 403 },
      ),
    };
  }
  return { ok: true, requestContext, effectivePlan };
}

export function csvResponse(csv: string, filename: string): Response {
  return new Response(csv, {
    headers: {
      "cache-control": "private, no-store",
      "content-disposition": buildContentDisposition(filename),
      "content-type": "text/csv; charset=utf-8",
      "x-content-type-options": "nosniff",
    },
  });
}

export function buildListCsvResponse<TRecord>(
  columns: readonly CsvColumn<TRecord>[],
  rows: readonly TRecord[],
  filenameBase: string,
): Response {
  return csvResponse(
    buildCsv(columns, rows),
    `${filenameBase}-${formatDateForExportFileName()}.csv`,
  );
}

/**
 * Shared single-document png→pdf pipeline (was copy-pasted across 3
 * [id]/export routes: format parse → printUrl → render → png|pdf).
 */
export async function exportSingleDocument(input: {
  request: Request;
  printUrl: string;
  businessId: string;
  pngFileName: string;
  pdfFileName: string;
  pdfTitle: string;
}): Promise<Response> {
  const formatResult = exportFormatSchema.safeParse(
    new URL(input.request.url).searchParams.get("format") ?? "pdf",
  );
  const format = formatResult.success ? formatResult.data : "pdf";
  const parsedPrintUrl = new URL(input.printUrl);
  const printPath = `${parsedPrintUrl.pathname}${parsedPrintUrl.search}`;

  if (isCloudDeployment()) {
    const allowed = await assertBusinessActionRateLimit({
      action: "document-export",
      scope: `document-export:${input.businessId}`,
      limit: DOCUMENT_EXPORT_DAILY_CAP,
      windowMs: DOCUMENT_EXPORT_DAILY_WINDOW_MS,
    });
    if (!allowed) {
      return NextResponse.json(
        {
          code: "EXPORT_DAILY_LIMIT",
          error: `Daily export limit reached (${DOCUMENT_EXPORT_DAILY_CAP} exports per 24 hours). Use your browser's print dialog from the print view instead.`,
          printUrl: printPath,
        },
        {
          status: 429,
          headers: {
            "cache-control": "private, no-store",
            "x-content-type-options": "nosniff",
          },
        },
      );
    }
  }

  const cookieHeader = input.request.headers.get("cookie");

  try {
    if (format === "png") {
      const png = await renderHtmlPageElementToPng({
        url: input.printUrl,
        selector: "[data-export-document]",
        cookieHeader,
      });

      return new Response(new Blob([Uint8Array.from(png)], { type: "image/png" }), {
        headers: {
          "cache-control": "private, no-store",
          "content-disposition": buildContentDisposition(input.pngFileName),
          "content-type": "image/png",
          "x-content-type-options": "nosniff",
        },
      });
    }

    const pdf = await renderHtmlPageElementToPdf({
      url: input.printUrl,
      cookieHeader,
      title: input.pdfTitle,
    });
    return new Response(
      new Blob([Uint8Array.from(pdf)], { type: "application/pdf" }),
      {
        headers: {
          "cache-control": "private, no-store",
          "content-disposition": buildContentDisposition(input.pdfFileName),
          "content-type": "application/pdf",
          "x-content-type-options": "nosniff",
        },
      },
    );
  } catch (error) {
    if (!isExportUnavailableError(error)) {
      throw error;
    }
    return NextResponse.json(
      {
        code: EXPORT_UNAVAILABLE_CODE,
        error: EXPORT_UNAVAILABLE_MESSAGE,
        printUrl: printPath,
      },
      {
        status: 503,
        headers: {
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
        },
      },
    );
  }
}
