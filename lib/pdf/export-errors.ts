export const EXPORT_UNAVAILABLE_CODE = "EXPORT_UNAVAILABLE";
export const EXPORT_UNAVAILABLE_MESSAGE =
  "Document export is not available on this server. Configure a browser service or use the print view instead.";

export type ExportUnavailableError = Error & {
  code: typeof EXPORT_UNAVAILABLE_CODE;
};

export function createExportUnavailableError(
  cause?: unknown,
): ExportUnavailableError {
  const error = new Error(EXPORT_UNAVAILABLE_MESSAGE) as ExportUnavailableError & {
    cause?: unknown;
  };
  error.code = EXPORT_UNAVAILABLE_CODE;
  if (cause !== undefined) {
    error.cause = cause;
  }
  return error;
}

export function isExportUnavailableError(
  error: unknown,
): error is ExportUnavailableError {
  return (
    error instanceof Error &&
    (error as { code?: unknown }).code === EXPORT_UNAVAILABLE_CODE
  );
}
