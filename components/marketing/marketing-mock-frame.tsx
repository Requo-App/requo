import type { ReactNode } from "react";

import { MockCardHeader } from "@/components/marketing/marketing-mock-primitives";
import { cn } from "@/lib/utils";

/** Landing illustration shell shared by every feature mock and solution demo. */
export function MarketingMockFrame({
  title,
  action,
  children,
  compact = false,
  chrome = "card",
  flush = false,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  /** The landing illustration shell; content sets the height. */
  compact?: boolean;
  /**
   * `none` keeps an outer surface in charge of the frame. The landing mocks
   * always use the card shell; only the standalone solution demos opt out.
   */
  chrome?: "card" | "none";
  /** Full-bleed rows instead of the padded article-style body. */
  flush?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none flex w-full flex-col font-sans text-left select-none",
        chrome === "card" ? "marketing-mock-card" : "bg-transparent",
        compact ? "" : "h-[20.5rem] sm:h-[22rem]",
      )}
      inert
    >
      <MockCardHeader action={action} title={title} />
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col",
          flush ? "overflow-hidden" : "gap-3 p-4",
        )}
      >
        {children}
      </div>
    </div>
  );
}
