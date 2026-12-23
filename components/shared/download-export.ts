import { toast } from "@/components/shared/notify";

type ExportErrorDetails = {
  code: string | null;
  message: string;
  printUrl: string | null;
};

async function readExportErrorDetails(
  response: Response,
): Promise<ExportErrorDetails | null> {
  try {
    const payload = (await response.json()) as {
      code?: unknown;
      error?: unknown;
      printUrl?: unknown;
    };
    if (!payload || typeof payload !== "object") return null;

    const printUrl =
      typeof payload.printUrl === "string" &&
      payload.printUrl.startsWith("/") &&
      !payload.printUrl.startsWith("//")
        ? payload.printUrl
        : null;

    return {
      code: typeof payload.code === "string" ? payload.code : null,
      message:
        typeof payload.error === "string"
          ? payload.error
          : "Could not export. Please try again.",
      printUrl,
    };
  } catch {
    return null;
  }
}

/**
 * Downloads a server export (PDF/PNG) via fetch so failures surface as a
 * toast instead of a blank error page in a new tab — the previous plain
 * `<a href>` behavior when the export route errored. The filename comes
 * from Content-Disposition when the route sets one, else the URL path.
 */
export async function downloadExport(href: string): Promise<void> {
  try {
    const response = await fetch(href);
    if (!response.ok) {
      const details = await readExportErrorDetails(response);
      const printFallback =
        details?.code === "EXPORT_DAILY_LIMIT"
          ? "Daily export limit reached"
          : details?.code === "EXPORT_UNAVAILABLE"
            ? "Export unavailable"
            : null;
      if (printFallback && details?.printUrl) {
        const printUrl = details.printUrl;
        toast.error(printFallback, {
          description: details.message,
          actions: [
            {
              label: "Print instead",
              onClick: () =>
                window.open(printUrl, "_blank", "noopener"),
            },
          ],
        });
        return;
      }

      throw new Error("Export failed");
    }

    const blob = await response.blob();
    const disposition = response.headers.get("Content-Disposition") ?? "";
    const filename = disposition.match(/filename="?([^"]+)"?/i)?.[1];
    const fallbackName =
      href.split(/[?#]/)[0]?.split("/").pop() || "export";

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename ?? fallbackName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  } catch {
    toast.error("Could not export. Please try again.");
  }
}
