"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { FormSection } from "@/components/shared/form-layout";
import { toast } from "@/components/shared/notify";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import {
  getInquiryContactHandleUrlPrefix,
  getInquiryFormFieldInputName,
  normalizeInquiryContactHandleEditableValue,
  type InquiryContactMethod,
  type InquiryFormSystemFieldDefinition,
} from "@/features/inquiries/form-config";
import { getPublicInquiryAttachmentHelpText } from "@/features/inquiries/plan-rules";
import type {
  PublicInquiryFormState,
  PublicInquiryBusiness,
} from "@/features/inquiries/types";
import type { PublicInquiryAttachmentToken } from "@/features/inquiries/components/inquiry-attachment-uploader";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";

import { ProjectField } from "./public-inquiry-form-project-fields";
import { PublicInquiryContactSection } from "./public-inquiry-form-contact-section";
import { PublicInquiryAttachmentSection } from "./public-inquiry-form-attachment-section";
import { PublicInquiryFormActions } from "./public-inquiry-form-actions";

type PublicInquiryFormProps = {
  business: PublicInquiryBusiness;
  action: (
    state: PublicInquiryFormState,
    formData: FormData,
  ) => Promise<PublicInquiryFormState>;
  previewMode?: boolean;
};

const initialState: PublicInquiryFormState = {};

export function PublicInquiryForm({
  business,
  action,
  previewMode = false,
}: PublicInquiryFormProps) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const [state, formAction, isPending] = useActionStateWithSonner(
    action,
    initialState,
  );
  const [attachment, setAttachment] =
    useState<PublicInquiryAttachmentToken | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [isAttachmentUploading, setIsAttachmentUploading] = useState(false);
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);
  const [canSubmit, setCanSubmit] = useState(false);
  const [contactMethod, setContactMethod] = useState<InquiryContactMethod>("email");
  const [contactHandle, setContactHandle] = useState("");
  const inquiryFormConfig = business.inquiryFormConfig;
  const attachmentHelpText = getPublicInquiryAttachmentHelpText(business.plan);
  const customerNameField = inquiryFormConfig.contactFields.customerName;
  const emailField = inquiryFormConfig.contactFields.email;
  const preferredContactField = inquiryFormConfig.contactFields.preferredContact;
  const attachmentField = useMemo<InquiryFormSystemFieldDefinition | null>(
    () =>
      inquiryFormConfig.projectFields.find(
        (field): field is InquiryFormSystemFieldDefinition =>
          field.kind === "system" &&
          field.key === "attachment" &&
          field.enabled,
      ) ?? null,
    [inquiryFormConfig.projectFields],
  );
  const projectFields = useMemo(
    () =>
      inquiryFormConfig.projectFields.filter(
        (field) =>
          field.kind === "custom" ||
          (field.kind === "system" &&
            field.enabled &&
            field.key !== "attachment"),
      ),
    [inquiryFormConfig.projectFields],
  );
  const groupLabels = inquiryFormConfig.groupLabels;
  const contactHandlePrefix = getInquiryContactHandleUrlPrefix(contactMethod);

  function getFieldMessage(fieldName: string) {
    return state.fieldErrors?.[fieldName]?.[0];
  }

  const syncCanSubmit = useCallback(() => {
    if (previewMode) {
      setCanSubmit(true);
      return;
    }

    const form = formRef.current;
    setCanSubmit(form ? form.checkValidity() : false);
  }, [previewMode]);

  function setNormalizedContactHandle(
    method: InquiryContactMethod,
    value: string,
  ) {
    setContactHandle(normalizeInquiryContactHandleEditableValue(method, value));
  }

  // Re-check validity whenever the contact method or handle changes.
  // Switching to a non-email method reveals a newly required contact-handle
  // field, and the handle is normalized on the way in — both change the
  // form's validity without a user-typed change event. A microtask ran
  // before React committed the new markup, so the check read the previous
  // DOM and left the submit button enabled.
  useEffect(() => {
    // Reads the rendered form's validity, which only changes after React
    // commits the new markup.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    syncCanSubmit();
  }, [contactHandle, contactMethod, syncCanSubmit]);

  return (
    <>
      <form
        ref={formRef}
        action={formAction}
        className="form-stack"
        onChangeCapture={syncCanSubmit}
        onInputCapture={syncCanSubmit}
        onSubmit={(event) => {
          if (isAttachmentUploading || attachmentError) {
            event.preventDefault();
            return;
          }

          if (!previewMode) {
            return;
          }

          event.preventDefault();
          setIsPreviewDialogOpen(true);
        }}
      >
        <PublicInquiryContactSection
          contactHandle={contactHandle}
          contactHandlePrefix={contactHandlePrefix}
          contactMethod={contactMethod}
          customerNameField={customerNameField}
          emailField={emailField}
          getFieldMessage={getFieldMessage}
          groupLabel={groupLabels.contact}
          isPending={isPending}
          onContactHandleChange={setContactHandle}
          onContactMethodChange={(value) => {
            const nextMethod = value as InquiryContactMethod;
            setContactMethod(nextMethod);
            setContactHandle("");
          }}
          onNormalizedContactHandle={setNormalizedContactHandle}
          preferredContactField={preferredContactField}
        />

        {projectFields.length ? (
          <FormSection title={groupLabels.project}>
            <FieldGroup>
              <div className="grid gap-5 sm:grid-cols-2">
                {projectFields.map((field) => {
                  const inputName = getInquiryFormFieldInputName(field);

                  return (
                    <ProjectField
                      key={inputName}
                      error={getFieldMessage(inputName)}
                      field={field}
                      isPending={isPending}
                    />
                  );
                })}
              </div>
            </FieldGroup>
          </FormSection>
        ) : null}

        {attachmentField ? (
          <PublicInquiryAttachmentSection
            attachment={attachment}
            attachmentError={attachmentError}
            attachmentField={attachmentField}
            attachmentHelpText={attachmentHelpText}
            business={business}
            getFieldMessage={getFieldMessage}
            isPending={isPending}
            onAttachmentChange={setAttachment}
            onAttachmentError={(message) => {
              setAttachmentError(message);
              if (message) toast.error(message);
            }}
            onUploadingChange={setIsAttachmentUploading}
          />
        ) : null}

        {/*
          Honeypot. Kept out of the accessibility tree and out of the
          browser's autofill heuristics: a field that a screen reader can
          reach, or that Chrome fills with a saved site URL, silently
          discards a real customer's inquiry. The name deliberately
          matches no autofill target.
        */}
        <div
          aria-hidden="true"
          className="absolute left-[-10000px] top-auto h-px w-px overflow-hidden"
        >
          <label htmlFor="company-fax-number">Leave this field empty</label>
          <input
            id="company-fax-number"
            name="company_fax_number"
            type="text"
            tabIndex={-1}
            autoComplete="new-password"
          />
        </div>

        <PublicInquiryFormActions
          attachmentError={attachmentError}
          businessName={business.name}
          canSubmit={canSubmit}
          isAttachmentUploading={isAttachmentUploading}
          isPending={isPending}
          onPreview={() => setIsPreviewDialogOpen(true)}
          previewMode={previewMode}
        />
      </form>

      <Dialog open={isPreviewDialogOpen} onOpenChange={setIsPreviewDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>This is a preview</DialogTitle>
            <DialogDescription>
              This preview lets you review the layout, fields, and copy only.
              Open the live page to send a real inquiry.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setIsPreviewDialogOpen(false)} type="button">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
