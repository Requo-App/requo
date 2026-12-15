"use client";

import { useEffect, useMemo, useState } from "react";

import { DashboardSidebarStack } from "@/components/shared/dashboard-layout";
import { getBusinessInvoicePath } from "@/features/businesses/routes";
import type { InvoiceActionState } from "@/features/invoices/types";
import { InvoicePreview, type InvoicePreviewItem } from "@/features/invoices/components/invoice-preview";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import { useProgressRouter } from "@/hooks/use-progress-router";

import { NewInvoiceDetailsSection } from "./new-invoice-form-details";
import { NewInvoiceLineItemsSection } from "./new-invoice-form-line-items";
import { NewInvoicePricingSection } from "./new-invoice-form-pricing";
import {
  createLineItem,
  parseQuantity,
  parseUnitPrice,
  type EditableLineItem,
  type NewInvoiceFormProps,
} from "./new-invoice-form-shared";

export type { NewInvoiceQuoteSnapshot } from "./new-invoice-form-shared";

const initialState: InvoiceActionState = {};

export function NewInvoiceForm({
  action,
  businessSlug,
  businessName,
  businessLogoStoragePath,
  currency,
  quote,
}: NewInvoiceFormProps) {
  const router = useProgressRouter();
  const [state, formAction, isPending] = useActionStateWithSonner(action, initialState);
  const isQuoteSourced = Boolean(quote);

  const [title, setTitle] = useState(quote?.title ?? "Invoice");
  const [customerName, setCustomerName] = useState(quote?.customerName ?? "");
  const [customerEmail, setCustomerEmail] = useState(quote?.customerEmail ?? "");
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [discount, setDiscount] = useState("0");
  const [tax, setTax] = useState("0");
  const [notes, setNotes] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("");
  const [rows, setRows] = useState<EditableLineItem[]>(() => [createLineItem()]);

  useEffect(() => {
    if (state.success && state.invoiceId) {
      router.replace(getBusinessInvoicePath(businessSlug, state.invoiceId));
    }
  }, [businessSlug, router, state.invoiceId, state.success]);

  const itemsError = state.fieldErrors?.items?.[0];
  const itemsJson = quote
    ? JSON.stringify(quote.items)
    : JSON.stringify(
        rows.map((row) => ({
          description: row.description,
          quantity: row.quantity,
          unitPriceInCents: row.unitPrice,
        })),
      );

  const parsedRows = useMemo(
    () =>
      rows.map((row) => {
        const quantity = parseQuantity(row.quantity);
        const unitPriceInCents = parseUnitPrice(row.unitPrice);
        return { ...row, quantity, unitPriceInCents, lineTotalInCents: quantity * unitPriceInCents };
      }),
    [rows],
  );

  const quotePreviewItems: InvoicePreviewItem[] = useMemo(
    () =>
      (quote?.items ?? []).map((item, index) => ({
        id: `quote-item-${index}`,
        description: item.description,
        quantity: item.quantity,
        unitPriceInCents: item.unitPriceInCents,
        lineTotalInCents: item.quantity * item.unitPriceInCents,
      })),
    [quote],
  );

  const previewItems: InvoicePreviewItem[] = quote ? quotePreviewItems : parsedRows;

  const subtotalInCents = previewItems.reduce((sum, item) => sum + item.lineTotalInCents, 0);
  const discountInCents = quote ? quote.discountInCents : (parseUnitPrice(discount) || 0);
  const taxInCents = quote ? quote.taxInCents : (parseUnitPrice(tax) || 0);
  const totalInCents = Math.max(0, subtotalInCents - discountInCents) + taxInCents;

  function updateRow(index: number, patch: Partial<EditableLineItem>) {
    setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  }

  function addRow() {
    setRows((current) => (current.length >= 100 ? current : [...current, createLineItem()]));
  }

  function removeRow(index: number) {
    setRows((current) => (current.length > 1 ? current.filter((_, rowIndex) => rowIndex !== index) : current));
  }

  return (
    <form action={formAction} className="dashboard-detail-layout items-start xl:grid-cols-[minmax(0,1.08fr)_0.92fr]">
      <input type="hidden" name="customerContactMethod" value={quote?.customerContactMethod ?? "email"} />
      <input type="hidden" name="customerContactHandle" value={quote?.customerContactHandle ?? ""} />
      <input type="hidden" name="taxLabel" value={quote?.taxLabel ?? ""} />
      <input type="hidden" name="items" value={itemsJson} />

      <DashboardSidebarStack className="min-w-0">
        <NewInvoiceDetailsSection
          currency={currency}
          customerEmail={customerEmail}
          customerName={customerName}
          dueDate={dueDate}
          fieldErrors={state.fieldErrors}
          isPending={isPending}
          issueDate={issueDate}
          quote={quote}
          setCustomerEmail={setCustomerEmail}
          setCustomerName={setCustomerName}
          setDueDate={setDueDate}
          setIssueDate={setIssueDate}
          setTitle={setTitle}
          title={title}
        />

        <NewInvoiceLineItemsSection
          currency={currency}
          discountInCents={discountInCents}
          isPending={isPending}
          isQuoteSourced={isQuoteSourced}
          itemsError={itemsError}
          onAddRow={addRow}
          onRemoveRow={removeRow}
          onUpdateRow={updateRow}
          parsedRows={parsedRows}
          quotePreviewItems={quotePreviewItems}
          quoteTaxLabel={quote?.taxLabel}
          rows={rows}
          subtotalInCents={subtotalInCents}
          taxInCents={taxInCents}
          totalInCents={totalInCents}
        />

        <NewInvoicePricingSection
          businessSlug={businessSlug}
          currency={currency}
          discount={discount}
          errorMessage={state.error}
          fieldErrors={state.fieldErrors}
          isPending={isPending}
          isQuoteSourced={isQuoteSourced}
          notes={notes}
          paymentTerms={paymentTerms}
          quote={quote}
          setDiscount={setDiscount}
          setNotes={setNotes}
          setPaymentTerms={setPaymentTerms}
          setTax={setTax}
          tax={tax}
        />
      </DashboardSidebarStack>

      <InvoicePreview
        businessName={businessName}
        businessLogoStoragePath={businessLogoStoragePath}
        businessSlug={businessSlug}
        title={title}
        customerName={customerName}
        customerEmail={customerEmail.trim() ? customerEmail.trim() : null}
        currency={currency}
        issueDate={issueDate}
        dueDate={dueDate}
        items={previewItems}
        subtotalInCents={subtotalInCents}
        discountInCents={discountInCents}
        taxInCents={taxInCents}
        taxLabel={quote?.taxLabel}
        totalInCents={totalInCents}
        notes={notes.trim() ? notes : null}
        paymentTerms={paymentTerms.trim() ? paymentTerms : null}
        className="xl:sticky xl:top-6 xl:self-start"
      />
    </form>
  );
}
