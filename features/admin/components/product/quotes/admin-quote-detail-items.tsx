/** Admin quote line items section. */

import {
  DashboardSection,
  DashboardTableContainer,
} from "@/components/shared/dashboard-layout";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatAdminMoney,
} from "@/features/admin/components/product/admin-product-format";
import type {
  AdminQuoteItem,
} from "@/features/admin/types";

export function AdminQuoteItemsSection({
  currency,
  items,
}: {
  currency: string;
  items: AdminQuoteItem[];
}) {
  return (
    <DashboardSection
      description={`${items.length} line items in position order.`}
      title="Items"
    >
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No line items on this quote.
        </p>
      ) : (
        <DashboardTableContainer innerClassName="border-border/60">
          <Table className="min-w-[36rem]">
            <TableCaption className="sr-only">
              Quote line items.
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Description</TableHead>
                <TableHead className="w-[5rem] text-right">Qty</TableHead>
                <TableHead className="w-[8rem] text-right">Unit</TableHead>
                <TableHead className="w-[8rem] text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="max-w-full">
                    <span className="block truncate text-sm text-foreground">
                      {item.description}
                    </span>
                  </TableCell>
                  <TableCell className="w-[5rem] text-right text-sm tabular-nums text-muted-foreground">
                    {item.quantity}
                  </TableCell>
                  <TableCell className="w-[8rem] text-right text-sm tabular-nums text-muted-foreground">
                    {formatAdminMoney(item.unitPriceInCents, currency)}
                  </TableCell>
                  <TableCell className="w-[8rem] text-right text-sm font-medium tabular-nums text-foreground">
                    {formatAdminMoney(item.lineTotalInCents, currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DashboardTableContainer>
      )}
    </DashboardSection>
  );
}
