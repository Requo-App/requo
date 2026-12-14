"use client";

/* -------------------------------------------------------------------------- */
/*  Skeleton fallbacks for streamed slots                                      */
/* -------------------------------------------------------------------------- */

export {
  BusinessSwitcherSkeleton,
  UserMenuSkeleton,
  MobileBusinessSwitcherSkeleton,
  MobileUserMenuSkeleton,
};

function BusinessSwitcherSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex h-8 w-full min-w-0 items-center gap-2 group-data-[collapsed=true]/sidebar:size-9 group-data-[collapsed=true]/sidebar:shrink-0 group-data-[collapsed=true]/sidebar:justify-center group-data-[collapsed=true]/sidebar:gap-0"
    >
      <div className="size-5 shrink-0 animate-pulse rounded-md bg-sidebar-accent" />
      <div className="h-4 min-w-0 flex-1 animate-pulse rounded-md bg-sidebar-accent group-data-[collapsed=true]/sidebar:hidden" />
      <div className="h-5 w-10 shrink-0 animate-pulse rounded-md bg-sidebar-accent group-data-[collapsed=true]/sidebar:hidden" />
      <div className="size-4 shrink-0 animate-pulse rounded bg-sidebar-accent group-data-[collapsed=true]/sidebar:hidden" />
    </div>
  );
}

function UserMenuSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex w-full items-center gap-3 rounded-lg px-2 py-2 group-data-[collapsed=true]/sidebar:w-9 group-data-[collapsed=true]/sidebar:justify-center group-data-[collapsed=true]/sidebar:gap-0 group-data-[collapsed=true]/sidebar:px-0 group-data-[collapsed=true]/sidebar:py-0"
    >
      <div className="size-8 shrink-0 animate-pulse rounded-lg bg-muted" />
      <div className="min-w-0 flex-1 space-y-1.5 group-data-[collapsed=true]/sidebar:hidden">
        <div className="h-3.5 w-24 animate-pulse rounded-md bg-muted" />
        <div className="h-3 w-32 animate-pulse rounded-md bg-muted" />
      </div>
    </div>
  );
}

function MobileBusinessSwitcherSkeleton() {
  return <div className="size-8 animate-pulse rounded-lg bg-muted" />;
}

function MobileUserMenuSkeleton() {
  return <div className="size-8 animate-pulse rounded-lg bg-muted" />;
}

export { BusinessSwitcher } from "./dashboard-shell-switcher";
export { DashboardUserMenu } from "./dashboard-shell-user-menu";
export { MobileBusinessSwitcher } from "./dashboard-shell-mobile-switcher";
