/** Collection, manager, and billing settings body fallbacks. */

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Body-only fallbacks for settings pages that render their real
 * <PageHeader /> synchronously and stream the form body via <Suspense>.
 *
 * These intentionally omit the page-header skeleton (which is what the
 * broader skeletons in `dashboard-settings-skeleton.tsx` include).
 */
import {
  CardSkeleton,
  TitleBlock,
} from "./settings-body-skeletons-shared";
export function SettingsCollectionBodySkeleton() {
  return (
    <div className="dashboard-side-stack">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/75 bg-muted/30 px-5 py-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-4 w-28 rounded-md" />
          <Skeleton className="h-5 w-24 rounded-md" />
        </div>
        <Skeleton className="h-9 w-36 rounded-md sm:h-8" />
      </div>
      <CardSkeleton>
        <TitleBlock titleWidth="w-32" descriptionWidth="w-44" />
        <div className="overflow-hidden rounded-xl border border-border/70 bg-card">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              className={cn(index > 0 && "border-t border-border/70")}
              key={index}
            >
              <div className="flex items-start justify-between gap-4 px-4 py-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-28 rounded-md" />
                  <Skeleton className="h-4 w-full rounded-md" />
                  <Skeleton className="h-4 w-11/12 rounded-md" />
                </div>
                <Skeleton className="size-8 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      </CardSkeleton>
    </div>
  );
}

export function ManagerBodySkeleton() {
  return (
    <div className="flex flex-col gap-8">
      {/* Action row */}
      <div className="flex justify-end gap-2">
        <Skeleton className="h-9 w-[8.5rem] rounded-md sm:h-8" />
      </div>

      {/* Form list table */}
      <div className="overflow-hidden rounded-xl border border-border/70 bg-card">
        <div className="border-b border-border/70 bg-muted/30 px-4 py-3">
          <div className="grid grid-cols-[18rem_12rem_8rem_9rem_3rem] gap-4">
            <Skeleton className="h-4 w-16 rounded-md" />
            <Skeleton className="h-4 w-20 rounded-md" />
            <Skeleton className="h-4 w-24 rounded-md" />
            <Skeleton className="h-4 w-14 rounded-md" />
            <Skeleton className="h-4 w-8 rounded-md" />
          </div>
        </div>
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            className={cn(
              "grid grid-cols-[18rem_12rem_8rem_9rem_3rem] items-center gap-4 px-4 py-4",
              index > 0 && "border-t border-border/70",
            )}
            key={index}
          >
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-32 rounded-md" />
              <Skeleton className="h-3 w-48 rounded-md" />
            </div>
            <Skeleton className="h-5 w-24 rounded-full" />
            <Skeleton className="h-4 w-8 rounded-md" />
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-8 w-8 rounded-md justify-self-end" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Static shell fallback for the billing settings page.
 *
 * Mirrors BillingStatusCard's real layout (flex-col gap-8, cards) with real
 * static copy — section headings, descriptions, detail labels, usage notes,
 * and the static action labels paint instantly. Only DB-backed values
 * (plan name, dates, payment method, usage numbers, portal/upgrade actions)
 * render as skeletons. Copy duplicated from billing-status-card.tsx — keep
 * in sync. The page already renders the sr-only title + max-w-2xl wrapper
 * synchronously around this fallback.
 */
export function BillingStatusStaticFallback() {
  const detailRows: Array<{ label: string; valueWidth: string }> = [
    { label: "Plan", valueWidth: "w-20" },
    { label: "Renewal date", valueWidth: "w-24" },
    { label: "Payment method", valueWidth: "w-28" },
    { label: "Price", valueWidth: "w-16" },
    { label: "Emails included", valueWidth: "w-24" },
  ];

  return (
    <div className="flex flex-col gap-8" aria-hidden="true">
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-foreground">Subscription</h2>
        <Skeleton className="h-4 w-64 max-w-full rounded-md" />
        <div className="rounded-xl border border-border/75 bg-card">
          <div className="flex flex-col gap-5 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-24 rounded-md" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="h-8 w-28 rounded-md" />
                <Skeleton className="h-8 w-32 rounded-md" />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 sm:gap-6">
              <div className="flex flex-col gap-3">
                {detailRows.slice(0, 3).map((row) => (
                  <div className="min-w-0 truncate text-sm" key={row.label}>
                    <span className="text-muted-foreground">{row.label} </span>
                    <Skeleton
                      className={`inline-block h-4 rounded-md align-middle ${row.valueWidth}`}
                    />
                  </div>
                ))}
              </div>
              <div className="flex flex-col gap-3 sm:border-l sm:border-border sm:pl-6">
                {detailRows.slice(3).map((row) => (
                  <div className="min-w-0 truncate text-sm" key={row.label}>
                    <span className="text-muted-foreground">{row.label} </span>
                    <Skeleton
                      className={`inline-block h-4 rounded-md align-middle ${row.valueWidth}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-foreground">Credits</h2>
        <p className="text-sm text-muted-foreground">
          Credits are used by AI quote drafts, the assistant, and agent chats.
        </p>
        <div className="rounded-xl border border-border/75 bg-card">
          <div className="flex flex-col gap-5 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-foreground">
                <Skeleton className="h-4 w-36 rounded-md" />
                <span className="text-muted-foreground">/month</span>
              </div>
              <Skeleton className="h-8 w-20 rounded-md" />
            </div>
            <div className="flex flex-col gap-2">
              <Skeleton className="h-1.5 w-full rounded-full" />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  Resets monthly
                </span>
                <Skeleton className="h-3 w-40 rounded-md" />
              </div>
            </div>
            <div className="flex flex-col gap-3 border-t border-border pt-4">
              <Skeleton className="h-5 w-48 rounded-md" />
              <div className="flex flex-col gap-2">
                <Skeleton className="h-1.5 w-full rounded-full" />
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-3 w-28 rounded-md" />
                  <Skeleton className="h-3 w-40 rounded-md" />
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-8 items-center rounded-md border border-border/70 px-3 text-sm font-medium text-foreground">
                View usage
              </span>
              <span className="inline-flex h-8 items-center rounded-md border border-border/70 px-3 text-sm font-medium text-foreground">
                How credits work
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
