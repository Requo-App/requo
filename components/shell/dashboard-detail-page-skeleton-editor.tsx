import {
  DashboardPage,
  DashboardSidebarStack,
} from "@/components/shared/dashboard-layout";
import { Skeleton } from "@/components/ui/skeleton";

import {
  FieldStack,
  SectionSkeleton,
  TwoFieldGrid,
} from "./dashboard-detail-page-skeleton-primitives";
import { QuotePreviewSkeleton } from "./dashboard-detail-page-skeleton-quote";

export function DashboardQuoteEditorSkeleton() {
  return (
    <DashboardPage>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-20 rounded-md" />
        <Skeleton className="h-6 w-full max-w-lg rounded-lg sm:h-7" />
      </div>

      <div className="dashboard-detail-layout items-start xl:grid-cols-[minmax(0,1.08fr)_0.92fr]">
        <DashboardSidebarStack className="min-w-0">
          {/* Section 1: Quote details */}
          <SectionSkeleton titleWidth="w-28">
            <FieldStack />
            <TwoFieldGrid />
            <FieldStack />
          </SectionSkeleton>

          {/* Section 2: Line items */}
          <SectionSkeleton
            action={<Skeleton className="h-9 w-24 rounded-md sm:h-8" />}
            titleWidth="w-24"
          >
            {/* Toolbar */}
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-32 rounded-lg" />
              <Skeleton className="h-8 w-20 rounded-lg" />
            </div>
            {/* Compact line item rows */}
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                className="flex items-center gap-2 rounded-lg border border-border/60 px-3 py-2.5"
                key={index}
              >
                <Skeleton className="size-3.5 shrink-0 rounded" />
                <Skeleton className="h-9 min-w-0 flex-1 rounded-md sm:h-8" />
                <Skeleton className="h-9 w-14 shrink-0 rounded-md sm:h-8" />
                <Skeleton className="h-9 w-24 shrink-0 rounded-md sm:h-8" />
                <Skeleton className="hidden h-4 w-16 shrink-0 rounded-md sm:block" />
                <Skeleton className="size-7 shrink-0 rounded-md" />
              </div>
            ))}
            {/* Totals */}
            <div className="mt-2 flex flex-col gap-2.5 border-t border-border/60 pt-4">
              <div className="flex items-center justify-between gap-4">
                <Skeleton className="h-4 w-16 rounded-md" />
                <Skeleton className="h-4 w-20 rounded-md" />
              </div>
              <div className="border-t border-border/60 pt-2.5">
                <div className="flex items-center justify-between gap-4">
                  <Skeleton className="h-4 w-12 rounded-md" />
                  <Skeleton className="h-5 w-24 rounded-md" />
                </div>
              </div>
            </div>
          </SectionSkeleton>

          {/* Section 3: Pricing & notes */}
          <SectionSkeleton titleWidth="w-32">
            <div className="grid gap-4 sm:grid-cols-3">
              <FieldStack />
              <FieldStack />
              <FieldStack />
            </div>
            <FieldStack area />
            <FieldStack area />
            <div className="dashboard-actions sm:justify-end">
              <Skeleton className="h-9 w-full rounded-md sm:h-8 sm:w-40" />
            </div>
          </SectionSkeleton>
        </DashboardSidebarStack>

        <QuotePreviewSkeleton className="xl:sticky xl:top-6 xl:self-start" />
      </div>
    </DashboardPage>
  );
}
