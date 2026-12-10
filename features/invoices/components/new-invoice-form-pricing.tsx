"use client";

import type { Dispatch, SetStateAction } from "react";
import Link from "next/link";

import { DashboardSection } from "@/components/shared/dashboard-layout";
import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { getBusinessInvoicesPath } from "@/features/businesses/routes";
import type { InvoiceActionState } from "@/features/invoices/types";
import { formatQuoteMoney } from "@/features/invoices/utils";

import {
  centsToInput,
  type NewInvoiceQuoteSnapshot,
} from "./new-invoice-form-shared";

/** Discount/tax inputs (or quote-synced readouts), notes, payment terms, submit footer. */
export function NewInvoicePricingSection({
  isQuoteSourced,
  isPending,
  businessSlug,
  currency,
  quote,
  fieldErrors,
  discount,
  setDiscount,
  tax,
  setTax,
  notes,
  setNotes,
  paymentTerms,
  setPaymentTerms,
  errorMessage,
}: {
  isQuoteSourced: boolean;
  isPending: boolean;
  businessSlug: string;
  currency: string;
  quote: NewInvoiceQuoteSnapshot | null;
  fieldErrors: InvoiceActionState["fieldErrors"];
  discount: string;
  setDiscount: Dispatch<SetStateAction<string>>;
  tax: string;
  setTax: Dispatch<SetStateAction<string>>;
  notes: string;
  setNotes: Dispatch<SetStateAction<string>>;
  paymentTerms: string;
  setPaymentTerms: Dispatch<SetStateAction<string>>;
  errorMessage: string | undefined;
}) {
  return (
        <DashboardSection
          contentClassName="flex flex-col gap-5"
          title="Pricing & notes"
          footer={
            <>
              <Button asChild variant="outline">
                <Link href={getBusinessInvoicesPath(businessSlug)}>Cancel</Link>
              </Button>
              <Button disabled={isPending} size="lg" type="submit">
                {isPending ? (
                  <>
                    <Spinner aria-hidden="true" data-icon="inline-start" />
                    Creating...
                  </>
                ) : (
                  "Create invoice"
                )}
              </Button>
            </>
          }
          footerClassName="w-full sm:justify-end"
        >
          <FieldGroup>
            {isQuoteSourced ? (
              <>
                <input type="hidden" name="discount" value={centsToInput(quote?.discountInCents ?? 0)} />
                <input type="hidden" name="tax" value={centsToInput(quote?.taxInCents ?? 0)} />
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <span className="text-sm leading-[1.35] font-medium">Discount</span>
                    <p className="text-sm tabular-nums text-muted-foreground">
                      {formatQuoteMoney(quote?.discountInCents ?? 0, currency)} · from {quote?.quoteNumber}
                    </p>
                  </div>
                  <div className="grid gap-1.5">
                    <span className="text-sm leading-[1.35] font-medium">
                      {quote?.taxLabel ? `Tax (${quote.taxLabel})` : "Tax"}
                    </span>
                    <p className="text-sm tabular-nums text-muted-foreground">
                      {formatQuoteMoney(quote?.taxInCents ?? 0, currency)} · from {quote?.quoteNumber}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                <Field data-invalid={Boolean(fieldErrors?.discountInCents) || undefined}>
                  <FieldLabel htmlFor="invoice-discount">Discount</FieldLabel>
                  <FieldContent>
                    <Input
                      aria-invalid={Boolean(fieldErrors?.discountInCents) || undefined}
                      disabled={isPending}
                      id="invoice-discount"
                      inputMode="decimal"
                      name="discount"
                      onChange={(event) => setDiscount(event.currentTarget.value)}
                      placeholder="0.00"
                      value={discount}
                    />
                    <FieldError errors={fieldErrors?.discountInCents?.map((message) => ({ message }))} />
                  </FieldContent>
                </Field>
                <Field data-invalid={Boolean(fieldErrors?.taxInCents) || undefined}>
                  <FieldLabel htmlFor="invoice-tax">Tax</FieldLabel>
                  <FieldContent>
                    <Input
                      aria-invalid={Boolean(fieldErrors?.taxInCents) || undefined}
                      disabled={isPending}
                      id="invoice-tax"
                      inputMode="decimal"
                      name="tax"
                      onChange={(event) => setTax(event.currentTarget.value)}
                      placeholder="0.00"
                      value={tax}
                    />
                    <FieldError errors={fieldErrors?.taxInCents?.map((message) => ({ message }))} />
                  </FieldContent>
                </Field>
              </div>
            )}

            <Field data-invalid={Boolean(fieldErrors?.notes) || undefined}>
              <FieldLabel htmlFor="invoice-notes">Notes</FieldLabel>
              <FieldContent>
                <Textarea
                  aria-invalid={Boolean(fieldErrors?.notes) || undefined}
                  disabled={isPending}
                  id="invoice-notes"
                  maxLength={4000}
                  name="notes"
                  onChange={(event) => setNotes(event.currentTarget.value)}
                  placeholder="Optional notes visible to the customer."
                  rows={2}
                  value={notes}
                />
                <FieldError errors={fieldErrors?.notes?.map((message) => ({ message }))} />
              </FieldContent>
            </Field>

            <Field data-invalid={Boolean(fieldErrors?.paymentTerms) || undefined}>
              <FieldLabel htmlFor="invoice-terms">Payment terms</FieldLabel>
              <FieldContent>
                <Textarea
                  aria-invalid={Boolean(fieldErrors?.paymentTerms) || undefined}
                  disabled={isPending}
                  id="invoice-terms"
                  maxLength={2000}
                  name="paymentTerms"
                  onChange={(event) => setPaymentTerms(event.currentTarget.value)}
                  placeholder="Payment terms, for example: due within 14 days."
                  rows={3}
                  value={paymentTerms}
                />
                <FieldError errors={fieldErrors?.paymentTerms?.map((message) => ({ message }))} />
              </FieldContent>
            </Field>
          </FieldGroup>

          {errorMessage ? (
            <p className="text-sm text-destructive-ink" role="alert">
              {errorMessage}
            </p>
          ) : null}
        </DashboardSection>
  );
}
