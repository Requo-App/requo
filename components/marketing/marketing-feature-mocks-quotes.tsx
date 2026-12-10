/** Landing quote preview mock: line items and totals. */
import {
  FileText,
  SendHorizontal,
  Sparkles,
} from "lucide-react";

import {
  MockAvatar,
  MockBadge,
  MockButton,
  MockList,
  mockSecondaryClassName,
  mockTitleClassName,
} from "@/components/marketing/marketing-mock-primitives";
import { cn } from "@/lib/utils";

import { MarketingMockFrame } from "./marketing-mock-frame";

export const quoteLineItems = [
  {
    description: "Maple cabinets",
    total: "$4,480",
    source: "From pricing library",
  },
  {
    description: "Quartz countertop",
    total: "$3,740",
    source: "Matched from Q-1031",
  },
] as const;

export function QuotePreviewMock({ compact }: { compact: boolean }) {
  return (
    <MarketingMockFrame
      action={<MockButton icon={SendHorizontal}>Send quote</MockButton>}
      compact={compact}
      flush
      title="Quote Q-1048"
    >
      <div className="flex shrink-0 items-center gap-2.5 border-b border-border/60 px-4 py-3">
        <MockAvatar initials="SJ" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className={cn(mockTitleClassName, "min-w-0")}>
              Sarah Jenkins
            </p>
            <MockBadge icon={FileText} label="Draft" tone="neutral" />
          </div>
          <p className={cn(mockSecondaryClassName, "min-w-0")}>
            Kitchen remodel
          </p>
        </div>
      </div>

      <MockList className="flex-1">
        {quoteLineItems.map((item) => (
          <div
            className="flex min-h-0 flex-1 items-center justify-between gap-3 px-4 py-2.5"
            key={item.description}
          >
            <div className="min-w-0">
              <p className={mockTitleClassName}>{item.description}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[0.6875rem] leading-4 text-muted-foreground">
                <Sparkles
                  aria-hidden="true"
                  className="size-3 shrink-0"
                />
                <span className="truncate">{item.source}</span>
              </p>
            </div>
            <p className="shrink-0 font-mono text-xs leading-4 font-semibold tabular-nums text-foreground">
              {item.total}
            </p>
          </div>
        ))}
      </MockList>

      <div className="flex shrink-0 items-baseline justify-between gap-3 border-t border-border/60 px-4 py-3">
        <p className="text-xs leading-4 font-medium text-muted-foreground">
          Total
        </p>
        <p className="font-mono text-sm leading-5 font-semibold tabular-nums tracking-tight text-foreground">
          $8,220
        </p>
      </div>
    </MarketingMockFrame>
  );
}

