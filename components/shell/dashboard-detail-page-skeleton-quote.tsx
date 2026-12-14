import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import {
  ContentPanel,
  InfoTileSkeleton,
} from "./dashboard-detail-page-skeleton-primitives";

/** Quote document preview skeleton used by quote detail and the quote editor. */

export function QuotePreviewSkeleton({ className }: { className?: string }) {
  // Document preview keeps customer-document proportions (opt-out of baked panel padding).
  return (
    <article data-padding="none" className={cn("section-panel overflow-hidden p-5 sm:p-6", className)}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 border-b border-border/80 pb-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-24 rounded-md" />
              <Skeleton className="h-9 w-56 rounded-md sm:h-8" />
              <Skeleton className="h-4 w-24 rounded-md" />
            </div>
            <ContentPanel lines={2} labelWidth="w-20" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <InfoTileSkeleton />
            <InfoTileSkeleton />
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-border/75 bg-[var(--surface-inset-bg)]">
          <div className="grid grid-cols-[minmax(0,1fr)_4rem_7rem_7rem] gap-0 border-b border-border/80 bg-muted/35 px-4 py-3">
            <Skeleton className="h-4 w-16 rounded-md" />
            <Skeleton className="mx-auto h-4 w-8 rounded-md" />
            <Skeleton className="ml-auto h-4 w-14 rounded-md" />
            <Skeleton className="ml-auto h-4 w-14 rounded-md" />
          </div>
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              className="grid grid-cols-[minmax(0,1fr)_4rem_7rem_7rem] gap-0 border-t border-border/80 px-4 py-3 first:border-t-0"
              key={index}
            >
              <Skeleton className="h-4 w-32 rounded-md" />
              <Skeleton className="mx-auto h-4 w-6 rounded-md" />
              <Skeleton className="ml-auto h-4 w-12 rounded-md" />
              <Skeleton className="ml-auto h-4 w-14 rounded-md" />
            </div>
          ))}
        </div>

        <div className="soft-panel ml-auto flex w-full max-w-sm flex-col gap-3 shadow-none">
          {Array.from({ length: 3 }).map((_, index) => (
            <div className="flex items-center justify-between gap-4" key={index}>
              <Skeleton className="h-4 w-16 rounded-md" />
              <Skeleton className="h-4 w-20 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}


