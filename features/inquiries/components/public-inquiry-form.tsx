"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { FormActions, FormSection } from "@/components/shared/form-layout";
import { toast } from "@/components/shared/notify";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Combobox } from "@/components/ui/combobox";
import {
  getInquiryContactHandleUrlPrefix,
  getInquiryFormFieldInputName,
  inquiryContactMethods,
  inquiryContactMethodLabels,
  normalizeInquiryContactHandleEditableValue,
  type InquiryContactMethod,
  type InquiryFormSystemFieldDefinition,
} from "@/features/inquiries/form-config";
import { getPublicInquiryAttachmentHelpText } from "@/features/inquiries/plan-rules";
import type {
  PublicInquiryFormState,
  PublicInquiryBusiness,
} from "@/features/inquiries/types";
import { InquiryAttachmentUploader } from "@/features/inquiries/components/inquiry-attachment-uploader";
import type { PublicInquiryAttachmentToken } from "@/features/inquiries/components/inquiry-attachment-uploader";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";

import { PrefixedContactHandleInput } from "./public-inquiry-form-contact-input";
import {
  FieldLabelText,
  ProjectField,
} from "./public-inquiry-form-project-fields";

type PublicInquiryFormProps = {
  business: PublicInquiryBusiness;
  action: (
    state: PublicInquiryFormState,
    formData: FormData,
  ) => Promise<PublicInquiryFormState>;
  previewMode?: boolean;
};

const initialState: PublicInquiryFormState = {};

const contactMethodOptions = inquiryContactMethods.map((method) => ({
  label: inquiryContactMethodLabels[method],
  value: method,
}));

// Standard contact handle placeholders used across all inquiry forms
function getContactHandlePlaceholder(method: InquiryContactMethod) {
  switch (method) {
    case "email":
      return "your@email.com";
    case "phone":
      return "+1 234 567 8900";
    case "facebook":
      return "your.page";
    case "instagram":
      return "@yourhandle";
    case "whatsapp":
      return "+1 234 567 8900";
    case "other":
      return "How should we reach you?";
  }
}

function getContactHandleInputType(method: InquiryContactMethod) {
  switch (method) {
    case "email":
      return "email";
    case "phone":
    case "whatsapp":
      return "tel";
    default:
      return "text";
  }
}

function getContactHandleInputMode(method: InquiryContactMethod) {
  switch (method) {
    case "email":
      return "email" as const;
    case "phone":
    case "whatsapp":
      return "tel" as const;
    default:
      return "text" as const;
  }
}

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
        <FormSection title={groupLabels.contact}>
          <FieldGroup>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field data-invalid={Boolean(getFieldMessage("customerName")) || undefined}>
                <FieldLabel htmlFor="inquiry-customerName">
                  <FieldLabelText
                    label={customerNameField.label}
                    required={customerNameField.required}
                  />
                </FieldLabel>
                <FieldContent>
                  <Input
                    autoComplete="name"
                    disabled={isPending}
                    id="inquiry-customerName"
                    maxLength={120}
                    minLength={2}
                    name="customerName"
                    placeholder={customerNameField.placeholder}
                    required={customerNameField.required}
                  />
                  <FieldError errors={getFieldMessage("customerName") ? [{ message: getFieldMessage("customerName")! }] : undefined} />
                </FieldContent>
              </Field>

              <Field data-invalid={Boolean(getFieldMessage("customerEmail")) || undefined}>
                <FieldLabel htmlFor="inquiry-customerEmail">
                  <FieldLabelText
                    label={emailField?.label ?? "Email"}
                    required
                  />
                </FieldLabel>
                <FieldContent>
                  <Input
                    autoComplete="email"
                    disabled={isPending}
                    id="inquiry-customerEmail"
                    maxLength={320}
                    name="customerEmail"
                    placeholder={emailField?.placeholder ?? "you@example.com"}
                    required
                    type="email"
                  />
                  <FieldError errors={getFieldMessage("customerEmail") ? [{ message: getFieldMessage("customerEmail")! }] : undefined} />
                </FieldContent>
              </Field>

              <Field data-invalid={Boolean(getFieldMessage("customerContactMethod")) || undefined}>
                <FieldLabel htmlFor="inquiry-contactMethod">
                  <FieldLabelText
                    label={preferredContactField.label}
                    required={preferredContactField.required}
                  />
                </FieldLabel>
                <FieldContent>
                  <input type="hidden" name="customerContactMethod" value={contactMethod} />
                  <Combobox
                    id="inquiry-contactMethod"
                    disabled={isPending}
                    options={contactMethodOptions}
                    placeholder={
                      preferredContactField.placeholder ?? "Choose how to reach you"
                    }
                    value={contactMethod}
                    onValueChange={(value) => {
                      const nextMethod = value as InquiryContactMethod;
                      setContactMethod(nextMethod);
                      setContactHandle("");
                    }}
                    aria-invalid={Boolean(getFieldMessage("customerContactMethod"))}
                  />
                  <FieldError errors={getFieldMessage("customerContactMethod") ? [{ message: getFieldMessage("customerContactMethod")! }] : undefined} />
                </FieldContent>
              </Field>

              {contactMethod !== "email" ? (
                <Field
                  data-invalid={Boolean(getFieldMessage("customerContactHandle")) || undefined}
                >
                  <FieldLabel htmlFor="inquiry-contactHandle">
                    <FieldLabelText label={inquiryContactMethodLabels[contactMethod]} required />
                  </FieldLabel>
                  <FieldContent>
                    {contactHandlePrefix ? (
                      <PrefixedContactHandleInput
                        ariaInvalid={Boolean(getFieldMessage("customerContactHandle"))}
                        disabled={isPending}
                        id="inquiry-contactHandle"
                        inputMode={getContactHandleInputMode(contactMethod)}
                        maxLength={320}
                        name="customerContactHandle"
                        onBlur={() =>
                          setNormalizedContactHandle(contactMethod, contactHandle)
                        }
                        onChange={setContactHandle}
                        onPaste={(value) =>
                          setNormalizedContactHandle(contactMethod, value)
                        }
                        placeholder={getContactHandlePlaceholder(contactMethod)}
                        prefix={contactHandlePrefix}
                        required={preferredContactField.required}
                        value={contactHandle}
                      />
                    ) : (
                      <Input
                        disabled={isPending}
                        id="inquiry-contactHandle"
                        inputMode={getContactHandleInputMode(contactMethod)}
                        maxLength={320}
                        name="customerContactHandle"
                        onBlur={(event) =>
                          setNormalizedContactHandle(
                            contactMethod,
                            event.currentTarget.value,
                          )
                        }
                        onChange={(event) =>
                          setContactHandle(event.currentTarget.value)
                        }
                        placeholder={getContactHandlePlaceholder(contactMethod)}
                        required={preferredContactField.required}
                        type={getContactHandleInputType(contactMethod)}
                        value={contactHandle}
                      />
                    )}
                    <FieldError errors={getFieldMessage("customerContactHandle") ? [{ message: getFieldMessage("customerContactHandle")! }] : undefined} />
                  </FieldContent>
                </Field>
              ) : null}
            </div>
          </FieldGroup>
        </FormSection>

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
                    onChange={setAttachment}
                    onError={(message) => {
                      setAttachmentError(message);
                      if (message) toast.error(message);
                    }}
                    onUploadingChange={setIsAttachmentUploading}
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

        <div className="toolbar-panel">
          <FormActions align="between" className="pt-0">
            <p className="text-sm leading-6 text-muted-foreground">
              {previewMode
                ? "Preview only. Inquiry submission is disabled on this page."
                : `Sent to ${business.name}.`}
            </p>
            <Button
              className="w-full sm:w-auto"
              disabled={
                !previewMode &&
                (isPending || isAttachmentUploading || !canSubmit || Boolean(attachmentError))
              }
              onClick={
                previewMode ? () => setIsPreviewDialogOpen(true) : undefined
              }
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

