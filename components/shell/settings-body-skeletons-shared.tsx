/** Shared primitive skeletons for settings body fallbacks. */
import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Body-only fallbacks for settings pages that render their real
 * <PageHeader /> synchronously and stream the form body via <Suspense>.
 *
 * These intentionally omit the page-header skeleton (which is what the
 * broader skeletons in `dashboard-settings-skeleton.tsx` include).
 */

export function CardSkeleton({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("section-panel", className)}>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

export function TitleBlock({ titleWidth = "w-40", descriptionWidth = "w-56" }) {
  return (
    <div className="space-y-2">
      <Skeleton className={cn("h-6 rounded-md", titleWidth)} />
      <Skeleton className={cn("h-4 rounded-md", descriptionWidth)} />
    </div>
  );
}

export function StaticSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="text-sm font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        {description ? (
          <p className="text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function StaticField({
  label,
  children,
  controlClassName,
}: {
  label: string;
  children?: ReactNode;
  controlClassName?: string;
}) {
  return (
    <div className="grid gap-3">
      <span className="text-sm font-medium leading-[1.35] text-foreground">
        {label}
      </span>
      <Skeleton className={controlClassName ?? "h-9 rounded-md sm:h-8"} />
      {children}
    </div>
  );
}

export function StaticSwitch() {
  return (
    <Skeleton
      className="h-6 w-11 shrink-0 rounded-full"
      aria-hidden="true"
    />
  );
}
