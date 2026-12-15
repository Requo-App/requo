
import {
  DashboardPage,
} from "@/components/shared/dashboard-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import {
  InvoiceDetailSkeleton,
  InquiryDetailSkeleton,
  PaymentDetailSkeleton,
  QuoteDetailSkeleton,
} from "./dashboard-detail-page-skeleton-variants";
import { AlertSkeleton } from "./dashboard-detail-page-skeleton-primitives";

export { DashboardQuoteEditorSkeleton } from "./dashboard-detail-page-skeleton-editor";

type DashboardDetailPageSkeletonProps = {
  variant?: "inquiry" | "quote" | "invoice" | "payment";
};

export function DashboardDetailPageSkeleton({
  variant = "inquiry",
}: DashboardDetailPageSkeletonProps) {
  const headerActionWidths =
    variant === "inquiry"
      ? ["sm:w-28", "sm:w-24", "sm:w-40"]
      : ["sm:w-28", "sm:w-24", "sm:w-32"];

  return (
    <DashboardPage className="pb-24">
      <header className="dashboard-detail-header">
        <div className="dashboard-detail-header-copy">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-24 rounded-md" />
            <Skeleton className="h-5 w-full max-w-xl rounded-md sm:h-6" />
            <Skeleton className="h-4 w-full max-w-2xl rounded-md" />
          </div>
          <div className="dashboard-detail-header-meta">
            {Array.from({
              length:
                variant === "inquiry" ? 4 : variant === "payment" ? 1 : 3,
            }).map((_, index) => (
              <Skeleton
                className={cn(
                  "h-8 rounded-full",
                  index === 0 ? "w-28" : index === 1 ? "w-32" : "w-36",
                )}
                key={index}
              />
            ))}
          </div>
        </div>
        <div className="dashboard-detail-header-actions">
          {headerActionWidths.map((width, index) => (
            <Skeleton
              className={cn("h-9 w-full rounded-md sm:h-8", width)}
              key={index}
            />
          ))}
        </div>
      </header>

      {variant === "quote" ? <AlertSkeleton /> : null}
      {variant === "inquiry" ? (
        <InquiryDetailSkeleton />
      ) : variant === "quote" ? (
        <QuoteDetailSkeleton />
      ) : variant === "payment" ? (
        <PaymentDetailSkeleton />
      ) : (
        <InvoiceDetailSkeleton />
      )}
    </DashboardPage>
  );
}
