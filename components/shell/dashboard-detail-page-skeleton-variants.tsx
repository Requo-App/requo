import {
  DashboardDetailLayout,
  DashboardSidebarStack,
} from "@/components/shared/dashboard-layout";
import { Skeleton } from "@/components/ui/skeleton";

import {
  ActionsSkeleton,
  ContentPanel,
  FeedSkeleton,
  InfoTileSkeleton,
  SectionSkeleton,
} from "./dashboard-detail-page-skeleton-primitives";
import { QuotePreviewSkeleton } from "./dashboard-detail-page-skeleton-quote";

/** Per-variant detail body skeletons (inquiry, quote, invoice, payment). */

export function InquiryDetailSkeleton() {
  return (
    <DashboardDetailLayout className="xl:grid-cols-[1.45fr_0.95fr]">
      <DashboardSidebarStack>
        <SectionSkeleton titleWidth="w-32" descriptionWidth="w-48">
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <InfoTileSkeleton key={index} />
            ))}
          </div>
          <ContentPanel lines={1} labelWidth="w-16" />
          <ContentPanel lines={6} labelWidth="w-20" />
          <Skeleton className="h-9 w-full sm:w-48 rounded-md sm:h-8" />
        </SectionSkeleton>

        <div className="dashboard-detail-support-grid">
          <SectionSkeleton titleWidth="w-28" descriptionWidth="w-56">
            <FeedSkeleton count={1} withBody />
            <Skeleton className="h-9 w-full rounded-md sm:h-8" />
          </SectionSkeleton>

          <SectionSkeleton titleWidth="w-36" descriptionWidth="w-56">
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoTileSkeleton compact />
              <InfoTileSkeleton compact />
            </div>
            <Skeleton className="h-9 w-full rounded-md sm:h-8" />
          </SectionSkeleton>

          <SectionSkeleton titleWidth="w-28" descriptionWidth="w-44">
            <FeedSkeleton count={1} />
            <Skeleton className="h-9 w-full rounded-md sm:h-8" />
          </SectionSkeleton>
        </div>
      </DashboardSidebarStack>

      <DashboardSidebarStack>
        <SectionSkeleton titleWidth="w-32" descriptionWidth="w-52">
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoTileSkeleton />
            <InfoTileSkeleton />
          </div>
          <ActionsSkeleton widths={["sm:w-36", "sm:w-11"]} />
        </SectionSkeleton>

        <SectionSkeleton titleWidth="w-24" descriptionWidth="w-56">
          <ContentPanel lines={1} labelWidth="w-24" />
        </SectionSkeleton>

        <SectionSkeleton titleWidth="w-28" descriptionWidth="w-48">
          <Skeleton className="h-6 w-20 rounded-full" />
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <InfoTileSkeleton key={index} />
            ))}
          </div>
          <ActionsSkeleton widths={["sm:w-36"]} />
        </SectionSkeleton>
      </DashboardSidebarStack>
    </DashboardDetailLayout>
  );
}

export function QuoteDetailSkeleton() {
  return (
    <DashboardDetailLayout className="xl:grid-cols-[minmax(0,1.05fr)_0.95fr]">
      <DashboardSidebarStack>
        <QuotePreviewSkeleton />

        <SectionSkeleton titleWidth="w-28" descriptionWidth="w-40">
          <FeedSkeleton count={1} />
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoTileSkeleton />
            <InfoTileSkeleton />
          </div>
        </SectionSkeleton>

        <SectionSkeleton titleWidth="w-28" descriptionWidth="w-44">
          <FeedSkeleton count={1} />
          <Skeleton className="h-9 w-full rounded-md sm:h-8" />
        </SectionSkeleton>

        <SectionSkeleton titleWidth="w-36" descriptionWidth="w-48">
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoTileSkeleton />
            <InfoTileSkeleton />
          </div>
          <Skeleton className="h-9 w-full rounded-md sm:h-8" />
        </SectionSkeleton>
      </DashboardSidebarStack>

      <DashboardSidebarStack>
        <SectionSkeleton titleWidth="w-32" descriptionWidth="w-52">
          <ContentPanel lines={3} labelWidth="w-32" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-28 rounded-md sm:h-8" />
            <Skeleton className="h-9 w-16 rounded-md sm:h-8" />
          </div>
        </SectionSkeleton>

        <SectionSkeleton titleWidth="w-32" descriptionWidth="w-52">
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoTileSkeleton />
            <InfoTileSkeleton />
          </div>
        </SectionSkeleton>

        <SectionSkeleton titleWidth="w-24" descriptionWidth="w-56">
          <ContentPanel lines={1} labelWidth="w-24" />
        </SectionSkeleton>
      </DashboardSidebarStack>
    </DashboardDetailLayout>
  );
}

export function InvoiceDetailSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <SectionSkeleton titleWidth="w-28" descriptionWidth="w-56">
        <div className="overflow-hidden rounded-xl border border-border/75">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              className="flex items-center justify-between gap-4 border-t border-border/80 px-4 py-3 first:border-t-0"
              key={index}
            >
              <Skeleton className="h-4 w-48 rounded-md" />
              <Skeleton className="h-4 w-16 rounded-md" />
            </div>
          ))}
        </div>
        <ContentPanel lines={3} labelWidth="w-16" />
      </SectionSkeleton>

      <SectionSkeleton titleWidth="w-24" descriptionWidth="w-64">
        <div className="grid gap-3 sm:grid-cols-3">
          <InfoTileSkeleton compact />
          <InfoTileSkeleton compact />
          <InfoTileSkeleton compact />
        </div>
        <Skeleton className="h-9 w-full rounded-md sm:h-8" />
      </SectionSkeleton>

      <SectionSkeleton titleWidth="w-20" descriptionWidth="w-52">
        <ContentPanel lines={2} labelWidth="w-24" />
      </SectionSkeleton>

      <SectionSkeleton titleWidth="w-28" descriptionWidth="w-44">
        <FeedSkeleton count={1} />
        <Skeleton className="h-9 w-full rounded-md sm:h-8" />
      </SectionSkeleton>
    </div>
  );
}

export function PaymentDetailSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <SectionSkeleton titleWidth="w-32" descriptionWidth="w-56">
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <InfoTileSkeleton key={index} />
          ))}
        </div>
        <ContentPanel lines={2} labelWidth="w-16" />
      </SectionSkeleton>

      <SectionSkeleton
        action={<Skeleton className="h-6 w-20 rounded-full" />}
        descriptionWidth="w-64"
        titleWidth="w-28"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <InfoTileSkeleton compact />
          <InfoTileSkeleton compact />
          <InfoTileSkeleton compact />
        </div>
        <Skeleton className="h-9 w-full rounded-md sm:h-8 sm:w-32" />
      </SectionSkeleton>
    </div>
  );
}
