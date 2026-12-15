/** Landing invoices preview mock: invoice list with statuses. */
import {
  CheckCircle2,
} from "lucide-react";

import {
  MockBadge,
  MockButton,
  MockList,
  MockRow,
  mockMonoClassName,
  mockSecondaryClassName,
  mockTitleClassName,
} from "@/components/marketing/marketing-mock-primitives";
import { cn } from "@/lib/utils";

import { MarketingMockFrame } from "./marketing-mock-frame";

const invoices = [
  {
    number: "INV-1042",
    customer: "Sarah Jenkins",
    service: "Kitchen remodel",
    total: "$3,740",
    status: "sent" as const,
  },
  {
    number: "INV-1041",
    customer: "Oakridge Property Management",
    service: "Maintenance",
    total: "$8,400",
    status: "paid" as const,
  },
] as const;

export function InvoicesPreviewMock({ compact }: { compact: boolean }) {
  return (
    <MarketingMockFrame compact={compact} flush title="Invoices">
      <MockList className="flex-1 justify-center">
        {invoices.map((invoice) => (
          <MockRow className="items-start" key={invoice.number}>
            <div className="min-w-0 flex-1">
              <p className={mockMonoClassName}>{invoice.number}</p>
              <p className={cn(mockTitleClassName, "mt-0.5")}>
                {invoice.customer}
              </p>
              <p className={cn(mockSecondaryClassName, "mt-0.5")}>
                {invoice.service}
              </p>
              <p className="mt-1 font-mono text-xs leading-4 font-semibold tabular-nums text-foreground">
                {invoice.total}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              <MockBadge
                label={invoice.status === "paid" ? "Paid" : "Sent"}
                tone={invoice.status === "paid" ? "success" : "highlight"}
              />
              <MockButton icon={CheckCircle2} variant="outline">
                Record payment
              </MockButton>
            </div>
          </MockRow>
        ))}
      </MockList>
    </MarketingMockFrame>
  );
}

