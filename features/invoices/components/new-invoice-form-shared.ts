/** New-invoice form shared types and money/quantity parsing helpers. */

import type { InvoiceActionState } from "@/features/invoices/types";
import { parseMoneyToCents } from "@/features/invoices/utils";

export type NewInvoiceQuoteSnapshot = {
  quoteNumber: string;
  title: string;
  customerName: string;
  customerEmail: string | null;
  customerContactMethod: string;
  customerContactHandle: string;
  items: Array<{ description: string; quantity: number; unitPriceInCents: number }>;
  discountInCents: number;
  taxInCents: number;
  taxLabel: string | null;
};

export type NewInvoiceFormProps = {
  action: (state: InvoiceActionState, formData: FormData) => Promise<InvoiceActionState>;
  businessSlug: string;
  businessName: string;
  businessLogoStoragePath?: string | null;
  currency: string;
  quote: NewInvoiceQuoteSnapshot | null;
};

export type EditableLineItem = {
  id: string;
  description: string;
  quantity: string;
  unitPrice: string;
};


/** Line item row after quantity/price parsing for preview and totals. */
export type ParsedLineItem = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: string;
  unitPriceInCents: number;
  lineTotalInCents: number;
};

export function centsToInput(cents: number) {
  return (cents / 100).toFixed(2);
}

export function parseQuantity(value: string) {
  const parsed = Number.parseInt(value.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function parseUnitPrice(value: string) {
  const parsed = parseMoneyToCents(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function createLineItem(): EditableLineItem {
  return {
    id: crypto.randomUUID(),
    description: "",
    quantity: "1",
    unitPrice: "0",
  };
}

