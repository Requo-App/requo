"use client";

/** One follow-up board column with progressive reveal and auto-sequence strip. */

import {
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useProgressiveReveal } from "@/hooks/use-progressive-reveal";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { FollowUpView } from "@/features/follow-ups/types";
import {
  type OptimisticActionResult,
} from "@/hooks/use-optimistic-mutation";
import {
  columns,
  type AutoSequenceItem,
} from "./follow-up-board-shared";
import { FollowUpCard, AutoSequenceCard } from "./follow-up-board-cards";
export function FollowUpColumn({
  column,
  items,
  businessSlug,
  autoSequences,
  onSelect,
  getMotionState,
  getItemRef,
  onOptimisticRemove,
  isPendingKey,
}: {
  column: (typeof columns)[number];
  items: FollowUpView[];
  businessSlug: string;
  autoSequences: AutoSequenceItem[];
  onSelect: (followUp: FollowUpView) => void;
  getMotionState: (id: string) => "exiting" | undefined;
  getItemRef: (id: string) => (node: HTMLElement | null) => void;
  onOptimisticRemove: (
    id: string,
    mutation?: () => Promise<OptimisticActionResult>,
  ) => void;
  isPendingKey: (key: string) => boolean;
}) {
  const { visibleCount, hasMore, sentinelRef, revealMore, showFewer } =
    useProgressiveReveal({
      total: items.length,
      initialBatch: column.collapsedLimit,
      batchSize: 5,
    });
  const visibleItems = items.slice(0, visibleCount);
  const isExpanded = visibleCount > column.collapsedLimit;
  const remaining = items.length - visibleCount;

  return (
    <section
      aria-label={column.label}
      className="flex min-h-48 flex-col gap-3 rounded-xl p-4 bg-muted/50"
    >
      <div className="flex items-center gap-2">
        {column.icon}
        <span className="text-sm font-medium">{column.label}</span>
        <Badge variant="secondary" className="ml-auto rounded-full">
          {items.length + autoSequences.length}
        </Badge>
      </div>

      <div className="flex flex-col gap-2">
        {visibleItems.length === 0 && autoSequences.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {column.key === "overdue"
              ? "You're all caught up — no overdue follow-ups."
              : column.key === "dueToday"
                ? "Nothing needs your attention today."
                : "Nothing scheduled."}
          </p>
        ) : null}
        {visibleItems.map((followUp) => (
          <FollowUpCard
            key={followUp.id}
            followUp={followUp}
            onSelect={onSelect}
            motionState={getMotionState(followUp.id)}
            itemRef={getItemRef(followUp.id)}
            onOptimisticRemove={onOptimisticRemove}
            isPendingKey={isPendingKey}
          />
        ))}
        {autoSequences.map((item) => (
          <AutoSequenceCard
            key={item.quoteId}
            item={item}
            businessSlug={businessSlug}
          />
        ))}
        {hasMore ? <div ref={sentinelRef} className="h-1" /> : null}
      </div>

      {items.length > column.collapsedLimit ? (
        <div className="flex items-center gap-2 pt-1">
          {hasMore ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={revealMore}
              className="text-muted-foreground"
              aria-label={`Show more ${column.label} follow-ups, ${remaining} remaining`}
            >
              <ChevronDown data-icon="inline-start" />
              Show more ({remaining} more)
            </Button>
          ) : null}
          {isExpanded ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={showFewer}
              className="text-muted-foreground"
              aria-label={`Show fewer ${column.label} follow-ups`}
            >
              <ChevronUp data-icon="inline-start" />
              Show fewer
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
