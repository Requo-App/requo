"use client";

import type { Dispatch, SetStateAction } from "react";

import { FormSection } from "@/components/shared/form-layout";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import type { InquiryFormSystemFieldDefinition } from "@/features/inquiries/form-config";
import type { PublicInquiryBusiness } from "@/features/inquiries/types";
import { InquiryAttachmentUploader, type PublicInquiryAttachmentToken } from "@/features/inquiries/components/inquiry-attachment-uploader";

import { FieldLabelText } from "./public-inquiry-form-project-fields";

/** Attachment upload section (rendered only when the form config enables it). */
export function PublicInquiryAttachmentSection({
  attachmentField,
  business,
  attachmentHelpText,
  isPending,
  attachment,
  onAttachmentChange,
  onAttachmentError,
  onUploadingChange,
  attachmentError,
  getFieldMessage,
}: {
  attachmentField: InquiryFormSystemFieldDefinition;
  business: PublicInquiryBusiness;
  attachmentHelpText: string;
  isPending: boolean;
  attachment: PublicInquiryAttachmentToken | null;
  onAttachmentChange: Dispatch<SetStateAction<PublicInquiryAttachmentToken | null>>;
  onAttachmentError: (message: string | null) => void;
  onUploadingChange: Dispatch<SetStateAction<boolean>>;
  attachmentError: string | null;
  getFieldMessage: (fieldName: string) => string | undefined;
}) {
  return (
          <FormSection title={attachmentField.label}>
            <FieldGroup>
              <Field
                data-invalid={
                  Boolean(attachmentError) ||
                  Boolean(getFieldMessage("attachment")) ||
                  undefined
                }
              >
                <FieldLabel htmlFor="inquiry-attachment">
                  <FieldLabelText label={attachmentField.label} required={false} />
                </FieldLabel>
                <FieldContent>
                  <InquiryAttachmentUploader
                    businessSlug={business.slug}
                    disabled={isPending}
                    serviceSlug={business.form.slug}
                    helpText={attachmentHelpText}
                    id="inquiry-attachment"
                    onChange={onAttachmentChange}
                    onError={onAttachmentError}
                    onUploadingChange={onUploadingChange}
                    value={attachment}
                  />
                  <FieldError
                    errors={
                      attachmentError
                        ? [{ message: attachmentError }]
                        : getFieldMessage("attachment")
                          ? [{ message: getFieldMessage("attachment")! }]
                          : undefined
                    }
                  />
                </FieldContent>
              </Field>
            </FieldGroup>
          </FormSection>
  );
}
