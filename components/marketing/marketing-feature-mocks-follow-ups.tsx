/** Landing follow-ups preview mock: due queue with channel badges. */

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

const followUps = [
  {
    title: "Follow up on kitchen quote",
    customer: "Sarah Jenkins",
    quoteId: "Q-1048",
    amount: "$8,220",
    bucket: "today" as const,
    primary: true,
  },
  {
    title: "Check in on bookshelves",
    customer: "Leo Park",
    quoteId: "Q-1049",
    amount: "$5,120",
    bucket: "upcoming" as const,
    primary: false,
  },
] as const;

export function FollowUpsPreviewMock({ compact }: { compact: boolean }) {
  return (
    <MarketingMockFrame compact={compact} flush title="Follow-ups">
      <MockList className="flex-1 justify-center">
        {followUps.map((item) => (
          <MockRow
            className={cn(
              "min-h-[5.25rem] items-start",
              item.primary && "bg-foreground/[0.04]",
            )}
            key={item.title}
          >
            <span
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 rounded-full border border-border/80 bg-transparent"
            />
            <div className="min-w-0 flex-1">
              <p className={mockTitleClassName}>{item.title}</p>
              <p className={cn(mockSecondaryClassName, "mt-0.5")}>
                {item.customer}
              </p>
              <p className={cn(mockMonoClassName, "mt-1")}>
                <span>{item.quoteId}</span>
                <span className="font-sans"> · </span>
                <span>{item.amount}</span>
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              <MockBadge
                label={item.bucket === "today" ? "Due today" : "Upcoming"}
                tone={item.bucket === "today" ? "warning" : "neutral"}
              />
              <MockButton variant={item.primary ? "default" : "ghost"}>
                Mark done
              </MockButton>
            </div>
          </MockRow>
        ))}
      </MockList>
    </MarketingMockFrame>
  );
}

