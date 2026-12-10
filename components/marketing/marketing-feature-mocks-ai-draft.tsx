/** Landing AI draft preview mock: generated quote draft review. */
import {
  ReceiptText,
  Sparkles,
} from "lucide-react";

import {
  MockButton,
  MockList,
  mockTitleClassName,
} from "@/components/marketing/marketing-mock-primitives";

import { MarketingMockFrame } from "./marketing-mock-frame";
import { quoteLineItems } from "./marketing-feature-mocks-quotes";

export function AIDraftPreviewMock({ compact }: { compact: boolean }) {
  return (
    <MarketingMockFrame
      action={
        <MockButton icon={Sparkles}>Generate with AI</MockButton>
      }
      compact={compact}
      flush
      title="Draft with AI"
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-border/60 bg-accent/50 px-4 py-3">
        <Sparkles
          aria-hidden="true"
          className="size-3.5 shrink-0 text-primary"
        />
        <p className="min-w-0 truncate text-xs leading-4 text-muted-foreground">
          <span className="font-semibold text-foreground">
            Sarah Jenkins
          </span>
          <span> · Kitchen remodel</span>
        </p>
      </div>

      <MockList className="flex-1 justify-center">
        {quoteLineItems.map((item) => (
          <div
            className="flex items-start justify-between gap-3 px-4 py-2.5"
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

      <div className="mt-auto flex shrink-0 justify-end border-t border-border/60 px-4 py-3">
        <MockButton icon={ReceiptText}>Apply draft</MockButton>
      </div>
    </MarketingMockFrame>
  );
}

