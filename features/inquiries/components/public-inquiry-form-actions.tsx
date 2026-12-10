"use client";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { FormActions } from "@/components/shared/form-layout";

/** Form toolbar: recipient note + submit/preview button with pending states. */
export function PublicInquiryFormActions({
  previewMode,
  businessName,
  isPending,
  isAttachmentUploading,
  canSubmit,
  attachmentError,
  onPreview,
}: {
  previewMode: boolean;
  businessName: string;
  isPending: boolean;
  isAttachmentUploading: boolean;
  canSubmit: boolean;
  attachmentError: string | null;
  onPreview: () => void;
}) {
  return (
        <div className="toolbar-panel">
          <FormActions align="between" className="pt-0">
            <p className="text-sm leading-6 text-muted-foreground">
              {previewMode
                ? "Preview only. Inquiry submission is disabled on this page."
                : `Sent to ${businessName}.`}
            </p>
            <Button
              className="w-full sm:w-auto"
              disabled={
                !previewMode &&
                (isPending || isAttachmentUploading || !canSubmit || Boolean(attachmentError))
              }
              onClick={previewMode ? onPreview : undefined}
              type={previewMode ? "button" : "submit"}
              size="lg"
            >
              {previewMode ? (
                "Preview only"
              ) : isPending ? (
                <>
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                  Sending inquiry...
                </>
              ) : (
                "Send"
              )}
            </Button>
          </FormActions>
        </div>
  );
}
