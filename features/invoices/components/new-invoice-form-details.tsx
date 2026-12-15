"use client";

import type { Dispatch, SetStateAction } from "react";

import {
  DashboardMetaPill,
  DashboardSection,
} from "@/components/shared/dashboard-layout";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { InvoiceActionState } from "@/features/invoices/types";

import type { NewInvoiceQuoteSnapshot } from "./new-invoice-form-shared";

/** Invoice details fields: title, customer, issue/due dates. */
export function NewInvoiceDetailsSection({
  currency,
  quote,
  fieldErrors,
  isPending,
  title,
  setTitle,
  customerName,
  setCustomerName,
  customerEmail,
  setCustomerEmail,
  issueDate,
  setIssueDate,
  dueDate,
  setDueDate,
}: {
  currency: string;
  quote: NewInvoiceQuoteSnapshot | null;
  fieldErrors: InvoiceActionState["fieldErrors"];
  isPending: boolean;
  title: string;
  setTitle: Dispatch<SetStateAction<string>>;
  customerName: string;
  setCustomerName: Dispatch<SetStateAction<string>>;
  customerEmail: string;
  setCustomerEmail: Dispatch<SetStateAction<string>>;
  issueDate: string;
  setIssueDate: Dispatch<SetStateAction<string>>;
  dueDate: string;
  setDueDate: Dispatch<SetStateAction<string>>;
}) {
  return (
        <DashboardSection
          action={<DashboardMetaPill>{currency}</DashboardMetaPill>}
          contentClassName="flex flex-col gap-5"
          title="Invoice details"
          description={
            quote
              ? `Converting accepted quote ${quote.quoteNumber}. Items, discount, and tax stay synced with the quote.`
              : "Who this invoice bills and when it is due."
          }
        >
          <FieldGroup>
            <Field data-invalid={Boolean(fieldErrors?.title) || undefined}>
              <FieldLabel htmlFor="invoice-title">Title</FieldLabel>
              <FieldContent>
                <Input
                  aria-invalid={Boolean(fieldErrors?.title) || undefined}
                  disabled={isPending}
                  id="invoice-title"
                  maxLength={200}
                  name="title"
                  onChange={(event) => setTitle(event.currentTarget.value)}
                  placeholder="Website redesign, monthly retainer"
                  required
                  value={title}
                />
                <FieldError errors={fieldErrors?.title?.map((message) => ({ message }))} />
              </FieldContent>
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field data-invalid={Boolean(fieldErrors?.customerName) || undefined}>
                <FieldLabel htmlFor="invoice-customer">Customer name</FieldLabel>
                <FieldContent>
                  <Input
                    aria-invalid={Boolean(fieldErrors?.customerName) || undefined}
                    disabled={isPending}
                    id="invoice-customer"
                    maxLength={200}
                    name="customerName"
                    onChange={(event) => setCustomerName(event.currentTarget.value)}
                    placeholder="Jordan Rivera"
                    required
                    value={customerName}
                  />
                  <FieldError errors={fieldErrors?.customerName?.map((message) => ({ message }))} />
                </FieldContent>
              </Field>
              <Field data-invalid={Boolean(fieldErrors?.customerEmail) || undefined}>
                <FieldLabel htmlFor="invoice-email">Customer email</FieldLabel>
                <FieldContent>
                  <Input
                    aria-invalid={Boolean(fieldErrors?.customerEmail) || undefined}
                    disabled={isPending}
                    id="invoice-email"
                    maxLength={320}
                    name="customerEmail"
                    onChange={(event) => setCustomerEmail(event.currentTarget.value)}
                    placeholder="jordan@example.com"
                    type="email"
                    value={customerEmail}
                  />
                  <FieldError errors={fieldErrors?.customerEmail?.map((message) => ({ message }))} />
                </FieldContent>
              </Field>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field data-invalid={Boolean(fieldErrors?.issueDate) || undefined}>
                <FieldLabel htmlFor="invoice-issue">Issue date</FieldLabel>
                <FieldContent>
                  <Input
                    aria-invalid={Boolean(fieldErrors?.issueDate) || undefined}
                    disabled={isPending}
                    id="invoice-issue"
                    name="issueDate"
                    onChange={(event) => setIssueDate(event.currentTarget.value)}
                    required
                    type="date"
                    value={issueDate}
                  />
                  <FieldError errors={fieldErrors?.issueDate?.map((message) => ({ message }))} />
                </FieldContent>
              </Field>
              <Field data-invalid={Boolean(fieldErrors?.dueDate) || undefined}>
                <FieldLabel htmlFor="invoice-due">Due date</FieldLabel>
                <FieldContent>
                  <Input
                    aria-invalid={Boolean(fieldErrors?.dueDate) || undefined}
                    disabled={isPending}
                    id="invoice-due"
                    name="dueDate"
                    onChange={(event) => setDueDate(event.currentTarget.value)}
                    required
                    type="date"
                    value={dueDate}
                  />
                  <FieldError errors={fieldErrors?.dueDate?.map((message) => ({ message }))} />
                </FieldContent>
              </Field>
            </div>
          </FieldGroup>
        </DashboardSection>
  );
}
