import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Shared skeleton primitives for dashboard detail pages. */

export function AlertSkeleton() {
  return (
    <div className="rounded-xl border border-border/85 px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-56 rounded-md" />
        <Skeleton className="h-4 w-full max-w-2xl rounded-md" />
      </div>
    </div>
  );
}

export function SectionSkeleton({
  children,
  action,
  titleWidth,
  descriptionWidth,
}: {
  children: ReactNode;
  action?: ReactNode;
  titleWidth: string;
  descriptionWidth?: string;
}) {
  return (
    <section className="section-panel">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <Skeleton className={`h-5 ${titleWidth} rounded-md`} />
            {descriptionWidth ? (
              <Skeleton className={`mt-2 h-4 ${descriptionWidth} rounded-md`} />
            ) : null}
          </div>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}

export function InfoTileSkeleton({ compact = false }: { compact?: boolean } = {}) {
  return (
    <div className="info-tile">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-20 rounded-md" />
        <Skeleton className="h-5 w-full rounded-md" />
        {!compact ? <Skeleton className="h-4 w-24 rounded-md" /> : null}
      </div>
    </div>
  );
}

export function FeedSkeleton({
  count,
  withAction = false,
  withBody = false,
}: {
  count: number;
  withAction?: boolean;
  withBody?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: count }).map((_, index) => (
        <div className="dashboard-detail-feed-item" key={index}>
          <div className="dashboard-detail-feed-heading">
            <div className="min-w-0 flex-1">
              <Skeleton className="h-4 w-full max-w-sm rounded-md" />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Skeleton className="h-3 w-24 rounded-md" />
                <Skeleton className="h-3 w-20 rounded-md" />
              </div>
            </div>
            {withAction ? <Skeleton className="h-9 w-24 rounded-md sm:h-8" /> : null}
          </div>
          {withBody ? (
            <div className="dashboard-detail-feed-body">
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-full rounded-md" />
                <Skeleton className="h-4 w-11/12 rounded-md" />
              </div>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function ContentPanel({
  lines,
  labelWidth = "w-16",
}: {
  lines: number;
  labelWidth?: string;
}) {
  return (
    <div className="soft-panel shadow-none">
      <Skeleton className={`h-3 ${labelWidth} rounded-md`} />
      <div className="mt-3 flex flex-col gap-2">
        {Array.from({ length: lines }).map((_, index) => (
          <Skeleton className="h-4 w-full rounded-md last:w-4/5" key={index} />
        ))}
      </div>
    </div>
  );
}

export function FieldStack({ area = false }: { area?: boolean }) {
  return (
    <div className="grid gap-3">
      <Skeleton className="h-4 w-24 rounded-md" />
      <Skeleton className={area ? "h-20 w-full rounded-md" : "h-9 w-full rounded-md sm:h-8"} />
    </div>
  );
}

export function TwoFieldGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FieldStack />
      <FieldStack />
    </div>
  );
}

export function ActionsSkeleton({ widths }: { widths: string[] }) {
  return (
    <div className="dashboard-actions sm:justify-end">
      {widths.map((width, index) => (
        <Skeleton className={cn("h-9 w-full rounded-md sm:h-8", width)} key={index} />
      ))}
    </div>
  );
}
