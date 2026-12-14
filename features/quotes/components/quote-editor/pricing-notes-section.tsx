"use client";

/** Pricing & notes section: validity, discount/tax, customer notes, terms. */

import {
  DashboardSection,
} from "@/components/shared/dashboard-layout";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type {
  QuoteEditorActionState,
  QuoteEditorValues,
} from "@/features/quotes/types";

import type { Dispatch, SetStateAction } from "react";

export function QuotePricingNotesSection({
  showFloatingUnsavedChanges,
  isPending,
  submitLabel,
  submitPendingLabel,
  fieldErrors,
  validUntil,
  setValidUntil,
  discount,
  setDiscount,
  discountType,
  setDiscountType,
  tax,
  setTax,
  taxType,
  setTaxType,
  taxLabel,
  notes,
  setNotes,
  terms,
  setTerms,
  currency,
}: {
  showFloatingUnsavedChanges: boolean;
  isPending: boolean;
  submitLabel: string;
  submitPendingLabel: string;
  fieldErrors: QuoteEditorActionState["fieldErrors"];
  validUntil: string;
  setValidUntil: Dispatch<SetStateAction<string>>;
  discount: string;
  setDiscount: Dispatch<SetStateAction<string>>;
  discountType: QuoteEditorValues["discountType"];
  setDiscountType: Dispatch<SetStateAction<QuoteEditorValues["discountType"]>>;
  tax: string;
  setTax: Dispatch<SetStateAction<string>>;
  taxType: QuoteEditorValues["taxType"];
  setTaxType: Dispatch<SetStateAction<QuoteEditorValues["taxType"]>>;
  taxLabel: string;
  notes: string;
  setNotes: Dispatch<SetStateAction<string>>;
  terms: string;
  setTerms: Dispatch<SetStateAction<string>>;
  currency: string;
}) {
  return (
        <DashboardSection
          contentClassName="flex flex-col gap-5"
          title="Pricing & notes"
          footer={
            showFloatingUnsavedChanges ? undefined : (
              <Button disabled={isPending} size="lg" type="submit">
                {isPending ? (
                  <>
                    <Spinner data-icon="inline-start" aria-hidden="true" />
                    {submitPendingLabel}
                  </>
                ) : (
                  submitLabel
                )}
              </Button>
            )
          }
          footerClassName="w-full sm:justify-end"
        >
          <FieldGroup>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field
                data-invalid={Boolean(fieldErrors?.validUntil) || undefined}
              >
                <FieldLabel htmlFor="quote-valid-until">Valid until</FieldLabel>
                <FieldContent>
                  <DatePicker
                    id="quote-valid-until"
                    name="validUntil"
                    onChange={setValidUntil}
                    required
                    value={validUntil}
                    disabled={isPending}
                  />
                  <FieldError
                    errors={
                      fieldErrors?.validUntil?.[0]
                        ? [{ message: fieldErrors.validUntil[0] }]
                        : undefined
                    }
                  />
                </FieldContent>
              </Field>

              <Field
                data-invalid={Boolean(fieldErrors?.discount) || undefined}
              >
                <FieldLabel htmlFor="quote-discount">Discount</FieldLabel>
                <FieldContent>
                  <input name="discount" type="hidden" value={discount} />
                  <input
                    name="discountType"
                    type="hidden"
                    value={discountType}
                  />
                  <div className="relative">
                    <Input
                      id="quote-discount"
                      className="pr-14"
                      inputMode="decimal"
                      max={discountType === "percentage" ? "100" : "1000000"}
                      placeholder={discountType === "percentage" ? "10" : "0.00"}
                      type="number"
                      min="0"
                      step={discountType === "percentage" ? "1" : "0.01"}
                      value={discount}
                      onChange={(event) => setDiscount(event.currentTarget.value)}
                      disabled={isPending}
                    />
                    <div className="absolute inset-y-1 right-1 flex items-center">
                      <button
                        type="button"
                        onClick={() =>
                          setDiscountType((prev) =>
                            prev === "percentage" ? "amount" : "percentage",
                          )
                        }
                        className="flex h-full w-10 items-center justify-center rounded bg-muted/60 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label="Toggle discount type"
                      >
                        {discountType === "percentage"
                          ? "%"
                          : currency === "USD"
                            ? "$"
                            : currency}
                      </button>
                    </div>
                  </div>
                  <FieldError
                    errors={
                      fieldErrors?.discount?.[0]
                        ? [{ message: fieldErrors.discount[0] }]
                        : undefined
                    }
                  />
                </FieldContent>
              </Field>

              <Field
                data-invalid={Boolean(fieldErrors?.tax) || undefined}
              >
                <FieldLabel htmlFor="quote-tax">Tax</FieldLabel>
                <FieldContent>
                  <input name="tax" type="hidden" value={tax} />
                  <input name="taxType" type="hidden" value={taxType} />
                  <input
                    name="taxLabel"
                    type="hidden"
                    value={taxLabel}
                  />
                  <div className="relative">
                    <Input
                      id="quote-tax"
                      className="pr-14"
                      inputMode="decimal"
                      max={taxType === "percentage" ? "100" : "1000000"}
                      placeholder={taxType === "percentage" ? "10" : "0.00"}
                      type="number"
                      min="0"
                      step={taxType === "percentage" ? "1" : "0.01"}
                      value={tax}
                      onChange={(event) => setTax(event.currentTarget.value)}
                      disabled={isPending}
                    />
                    <div className="absolute inset-y-1 right-1 flex items-center">
                      <button
                        type="button"
                        onClick={() =>
                          setTaxType((prev) =>
                            prev === "percentage" ? "amount" : "percentage",
                          )
                        }
                        className="flex h-full w-10 items-center justify-center rounded bg-muted/60 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label="Toggle tax type"
                      >
                        {taxType === "percentage"
                          ? "%"
                          : currency === "USD"
                            ? "$"
                            : currency}
                      </button>
                    </div>
                  </div>
                  <FieldError
                    errors={
                      fieldErrors?.tax?.[0]
                        ? [{ message: fieldErrors.tax[0] }]
                        : undefined
                    }
                  />
                </FieldContent>
              </Field>
            </div>

            <Field data-invalid={Boolean(fieldErrors?.notes) || undefined}>
              <FieldLabel htmlFor="quote-notes">Customer-facing notes</FieldLabel>
              <FieldContent>
                <Textarea
                  id="quote-notes"
                  maxLength={4000}
                  rows={2}
                  value={notes}
                  onChange={(event) => setNotes(event.currentTarget.value)}
                  placeholder="Additional context visible to the customer on the quote."
                  disabled={isPending}
                />
                <FieldError
                  errors={
                    fieldErrors?.notes?.[0]
                      ? [{ message: fieldErrors.notes[0] }]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>

            <Field data-invalid={Boolean(fieldErrors?.terms) || undefined}>
              <FieldLabel htmlFor="quote-terms">Terms & conditions</FieldLabel>
              <FieldContent>
                <Textarea
                  id="quote-terms"
                  maxLength={4000}
                  name="terms"
                  rows={3}
                  value={terms}
                  onChange={(event) => setTerms(event.currentTarget.value)}
                  placeholder="Payment terms, warranty, cancellation policy."
                  disabled={isPending}
                />
                <FieldError
                  errors={
                    fieldErrors?.terms?.[0]
                      ? [{ message: fieldErrors.terms[0] }]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>
          </FieldGroup>
        </DashboardSection>
  );
}
