"use client";

import { Plus, Trash2 } from "lucide-react";

import { DashboardSection } from "@/components/shared/dashboard-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { formatQuoteMoney } from "@/features/invoices/utils";
import type { InvoicePreviewItem } from "@/features/invoices/components/invoice-preview";

import type {
  EditableLineItem,
  ParsedLineItem,
} from "./new-invoice-form-shared";

/** Line items editor (or quote snapshot) with running totals. */
export function NewInvoiceLineItemsSection({
  isQuoteSourced,
  isPending,
  currency,
  quotePreviewItems,
  parsedRows,
  rows,
  itemsError,
  subtotalInCents,
  discountInCents,
  taxInCents,
  totalInCents,
  quoteTaxLabel,
  onAddRow,
  onUpdateRow,
  onRemoveRow,
}: {
  isQuoteSourced: boolean;
  isPending: boolean;
  currency: string;
  quotePreviewItems: InvoicePreviewItem[];
  parsedRows: ParsedLineItem[];
  rows: EditableLineItem[];
  itemsError: string | undefined;
  subtotalInCents: number;
  discountInCents: number;
  taxInCents: number;
  totalInCents: number;
  quoteTaxLabel: string | null | undefined;
  onAddRow: () => void;
  onUpdateRow: (index: number, patch: Partial<EditableLineItem>) => void;
  onRemoveRow: (index: number) => void;
}) {
  return (
        <DashboardSection
          action={
            isQuoteSourced ? null : (
              <Button disabled={isPending} onClick={onAddRow} type="button" variant="outline">
                <Plus data-icon="inline-start" />
                Add item
              </Button>
            )
          }
          contentClassName="flex flex-col gap-3"
          title="Line items"
          description={
            isQuoteSourced
              ? "Copied from the accepted quote. The invoice keeps its own snapshot."
              : "What this invoice charges for."
          }
        >
          {isQuoteSourced ? (
            <div className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/75 bg-card">
              {quotePreviewItems.map((item) => (
                <div className="flex items-center justify-between gap-3 px-4 py-3" key={item.id}>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.description || "Line item"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.quantity} × {formatQuoteMoney(item.unitPriceInCents, currency)}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-medium tabular-nums text-foreground">
                    {formatQuoteMoney(item.lineTotalInCents, currency)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {parsedRows.map((row, index) => (
                <div className="rounded-xl border border-border/75 bg-card p-3" key={row.id}>
                  <Input
                    aria-label={`Line item ${index + 1} description`}
                    disabled={isPending}
                    maxLength={500}
                    onChange={(event) => onUpdateRow(index, { description: event.target.value })}
                    placeholder="Description"
                    value={row.description}
                  />
                  <div className="mt-2 grid grid-cols-[4.5rem_1fr_auto] items-center gap-2">
                    <Input
                      aria-label={`Line item ${index + 1} quantity`}
                      disabled={isPending}
                      inputMode="numeric"
                      min={1}
                      onChange={(event) => onUpdateRow(index, { quantity: event.target.value })}
                      placeholder="Qty"
                      type="number"
                      value={rows[index].quantity}
                    />
                    <Input
                      aria-label={`Line item ${index + 1} unit price`}
                      disabled={isPending}
                      inputMode="decimal"
                      onChange={(event) => onUpdateRow(index, { unitPrice: event.target.value })}
                      placeholder="0.00"
                      value={rows[index].unitPrice}
                    />
                    <div className="flex items-center gap-1">
                      <span className="hidden text-sm font-medium tabular-nums text-foreground sm:inline sm:min-w-20 sm:text-right">
                        {formatQuoteMoney(row.lineTotalInCents, currency)}
                      </span>
                      <Button
                        aria-label={`Remove line item ${index + 1}`}
                        disabled={isPending || rows.length <= 1}
                        onClick={() => onRemoveRow(index)}
                        size="icon"
                        title={`Remove line item ${index + 1}`}
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {itemsError ? (
            <p className="text-sm text-destructive-ink" role="alert">
              {itemsError}
            </p>
          ) : null}

          <div className="mt-2 flex flex-col gap-2.5 border-t border-border/60 pt-4">
            <TotalsRow label="Subtotal" value={formatQuoteMoney(subtotalInCents, currency)} />
            {discountInCents > 0 ? (
              <TotalsRow label="Discount" value={`-${formatQuoteMoney(discountInCents, currency)}`} />
            ) : null}
            {taxInCents > 0 ? (
              <TotalsRow
                label={quoteTaxLabel ? `Tax (${quoteTaxLabel})` : "Tax"}
                value={formatQuoteMoney(taxInCents, currency)}
              />
            ) : null}
            <Separator />
            <TotalsRow label="Total" value={formatQuoteMoney(totalInCents, currency)} strong />
          </div>
        </DashboardSection>
  );
}

function TotalsRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={strong ? "text-base font-semibold text-foreground" : "text-sm font-medium text-foreground tabular-nums"}>
        {value}
      </span>
    </div>
  );
}
