import { toast } from "@/components/shared/notify";

/**
 * Downloads a server export (PDF/PNG) via fetch so failures surface as a
 * toast instead of a blank error page in a new tab — the previous plain
 * `<a href>` behavior when the export route errored. The filename comes
 * from Content-Disposition when the route sets one, else the URL path.
 */
export async function downloadExport(href: string): Promise<void> {
  try {
    const response = await fetch(href);
    if (!response.ok) throw new Error("Export failed");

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
