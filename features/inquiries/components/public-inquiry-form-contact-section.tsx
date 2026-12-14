"use client";

import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Combobox } from "@/components/ui/combobox";
import { FormSection } from "@/components/shared/form-layout";
import {
  inquiryContactMethodLabels,
  type InquiryContactFieldConfig,
  type InquiryContactMethod,
} from "@/features/inquiries/form-config";

import { PrefixedContactHandleInput } from "./public-inquiry-form-contact-input";
import { FieldLabelText } from "./public-inquiry-form-project-fields";
import {
  contactMethodOptions,
  getContactHandleInputMode,
  getContactHandleInputType,
  getContactHandlePlaceholder,
} from "./public-inquiry-form-contact";

/** Contact section: name, email, preferred contact method + handle. */
export function PublicInquiryContactSection({
  groupLabel,
  customerNameField,
  emailField,
  preferredContactField,
  isPending,
  getFieldMessage,
  contactMethod,
  onContactMethodChange,
  contactHandle,
  contactHandlePrefix,
  onContactHandleChange,
  onNormalizedContactHandle,
}: {
  groupLabel: string;
  customerNameField: InquiryContactFieldConfig;
  emailField: InquiryContactFieldConfig | undefined;
  preferredContactField: InquiryContactFieldConfig;
  isPending: boolean;
  getFieldMessage: (fieldName: string) => string | undefined;
  contactMethod: InquiryContactMethod;
  onContactMethodChange: (value: string) => void;
  contactHandle: string;
  contactHandlePrefix: string;
  onContactHandleChange: (value: string) => void;
  onNormalizedContactHandle: (method: InquiryContactMethod, value: string) => void;
}) {
  return (
        <FormSection title={groupLabel}>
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
                    onValueChange={onContactMethodChange}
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
                          onNormalizedContactHandle(contactMethod, contactHandle)
                        }
                        onChange={onContactHandleChange}
                        onPaste={(value) =>
                          onNormalizedContactHandle(contactMethod, value)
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
                          onNormalizedContactHandle(
                            contactMethod,
                            event.currentTarget.value,
                          )
                        }
                        onChange={(event) =>
                          onContactHandleChange(event.currentTarget.value)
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
  );
}
