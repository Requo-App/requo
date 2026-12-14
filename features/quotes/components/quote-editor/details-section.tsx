"use client";

/** Quote details section: title and customer contact fields. */

import {
  DashboardMetaPill,
  DashboardSection,
} from "@/components/shared/dashboard-layout";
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
  inquiryContactMethods,
  inquiryContactMethodLabels,
  type InquiryContactMethod,
} from "@/features/inquiries/form-config";
import type {
  QuoteEditorActionState,
  QuoteEditorValues,
} from "@/features/quotes/types";

import type { QuoteEditorProps } from "./types";
import {
  getQuoteContactHandleLabel,
} from "./utils";
import { LinkedInquiryPanel } from "./linked-inquiry-panel";

import type { Dispatch, SetStateAction } from "react";

export function QuoteDetailsSection({
  quoteNumber,
  currency,
  businessSlug,
  linkedInquiry,
  customerFieldsLocked,
  isPending,
  fieldErrors,
  title,
  setTitle,
  customerName,
  setCustomerName,
  customerContactMethod,
  setCustomerContactMethod,
  customerContactHandle,
  setCustomerContactHandle,
}: {
  quoteNumber: QuoteEditorProps["quoteNumber"];
  currency: string;
  businessSlug: string;
  linkedInquiry: QuoteEditorProps["linkedInquiry"];
  customerFieldsLocked: boolean;
  isPending: boolean;
  fieldErrors: QuoteEditorActionState["fieldErrors"];
  title: string;
  setTitle: Dispatch<SetStateAction<string>>;
  customerName: string;
  setCustomerName: Dispatch<SetStateAction<string>>;
  customerContactMethod: QuoteEditorValues["customerContactMethod"];
  setCustomerContactMethod: Dispatch<
    SetStateAction<QuoteEditorValues["customerContactMethod"]>
  >;
  customerContactHandle: string;
  setCustomerContactHandle: Dispatch<SetStateAction<string>>;
}) {
  return (
        <DashboardSection
          action={
            <>
              {quoteNumber ? (
                <DashboardMetaPill className="text-foreground">
                  {quoteNumber}
                </DashboardMetaPill>
              ) : null}
              <DashboardMetaPill>{currency}</DashboardMetaPill>
            </>
          }
          contentClassName="flex flex-col gap-5"
          title="Quote details"
        >
          {linkedInquiry ? (
            <LinkedInquiryPanel
              businessSlug={businessSlug}
              inquiry={linkedInquiry}
            />
          ) : null}

          <FieldGroup>
            <Field data-invalid={Boolean(fieldErrors?.title) || undefined}>
              <FieldLabel htmlFor="quote-title">Quote title</FieldLabel>
              <FieldContent>
                <Input
                  id="quote-title"
                  maxLength={160}
                  minLength={2}
                  name="title"
                  value={title}
                  onChange={(event) => setTitle(event.currentTarget.value)}
                  placeholder="Website design proposal, banner printing quote"
                  required
                  disabled={isPending}
                />
                <FieldError
                  errors={
                    fieldErrors?.title?.[0]
                      ? [{ message: fieldErrors.title[0] }]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>

            {customerFieldsLocked ? (
              <>
                <input type="hidden" name="customerName" value={customerName} />
                <input type="hidden" name="customerContactHandle" value={customerContactHandle} />
              </>
            ) : null}

            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                data-invalid={Boolean(fieldErrors?.customerName) || undefined}
              >
                <FieldLabel htmlFor="quote-customer-name">
                  Customer name
                </FieldLabel>
                <FieldContent>
                  <Input
                    id="quote-customer-name"
                    maxLength={120}
                    minLength={2}
                    name={customerFieldsLocked ? undefined : "customerName"}
                    value={customerName}
                    onChange={(event) =>
                      setCustomerName(event.currentTarget.value)
                    }
                    placeholder="Jordan Rivera"
                    required
                    disabled={isPending || customerFieldsLocked}
                  />
                  <FieldError
                    errors={
                      fieldErrors?.customerName?.[0]
                        ? [{ message: fieldErrors.customerName[0] }]
                        : undefined
                    }
                  />
                </FieldContent>
              </Field>

              <Field
                data-invalid={
                  Boolean(fieldErrors?.customerContactHandle) || undefined
                }
              >
                <FieldLabel htmlFor="quote-customer-contact-handle">
                  {getQuoteContactHandleLabel(customerContactMethod)}
                </FieldLabel>
                <FieldContent>
                  <Input
                    key={customerContactMethod}
                    disabled={isPending || customerFieldsLocked}
                    id="quote-customer-contact-handle"
                    maxLength={320}
                    name={customerFieldsLocked ? undefined : "customerContactHandle"}
                    type={customerContactMethod === "email" ? "email" : "text"}
                    autoComplete={customerContactMethod === "email" ? "email" : "off"}
                    inputMode={customerContactMethod === "phone" || customerContactMethod === "whatsapp" ? "tel" : "text"}
                    placeholder={
                      customerContactMethod === "email"
                        ? "jordan@example.com"
                        : customerContactMethod === "phone" || customerContactMethod === "whatsapp"
                          ? "+1 (555) 000-0000"
                          : customerContactMethod === "facebook"
                            ? "facebook.com/username"
                            : customerContactMethod === "instagram"
                              ? "@username"
                              : "Details"
                    }
                    required
                    value={customerContactHandle}
                    onChange={(event) =>
                      setCustomerContactHandle(event.currentTarget.value)
                    }
                  />
                  <FieldError
                    errors={
                      fieldErrors?.customerContactHandle?.[0]
                        ? [{ message: fieldErrors.customerContactHandle[0] }]
                        : undefined
                    }
                  />
                </FieldContent>
              </Field>
            </div>

            <Field
              data-invalid={
                Boolean(fieldErrors?.customerContactMethod) || undefined
              }
            >
              <FieldLabel htmlFor="quote-customer-contact-method">
                Preferred channel
              </FieldLabel>
              <FieldContent>
                <input type="hidden" name="customerContactMethod" value={customerContactMethod} />
                <Combobox
                  disabled={isPending || customerFieldsLocked}
                  id="quote-customer-contact-method"
                  onValueChange={(value) => {
                    if (value) {
                      setCustomerContactMethod(value as InquiryContactMethod);
                    }
                  }}
                  options={inquiryContactMethods.map((method) => ({
                    label: inquiryContactMethodLabels[method],
                    value: method,
                  }))}
                  placeholder="Select..."
                  value={customerContactMethod}
                />
                <FieldError
                  errors={
                    fieldErrors?.customerContactMethod?.[0]
                      ? [{ message: fieldErrors.customerContactMethod[0] }]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>

          </FieldGroup>
        </DashboardSection>
  );
}
