"use client";

import type { RefObject, ReactNode } from "react";
import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CloseButton } from "@/components/shared/close-button";
import { cn } from "@/lib/utils";

import { DashboardUserMenu } from "./dashboard-user-menu";
import { Collapsible, SidebarTriggerIcon } from "./dashboard-sidebar-nav-item";

/** Pinned sidebar header: user slot + collapse/close toggle and quick search. */
export function DashboardSidebarHeader({
  collapsed,
  mobile,
  flat,
  topSlot,
  suppressUserHover,
  onHoverSuppressionEnd,
  onClose,
  onToggleCollapse,
  searchActive,
  query,
  onQueryChange,
  shortcutHint,
  searchTriggerRef,
  searchFieldRef,
  searchInputRef,
  onActivateSearch,
  onDeactivateSearch,
  searchLabel = "Search",
}: {
  collapsed: boolean;
  mobile: boolean;
  flat: boolean;
  topSlot?: ReactNode;
  suppressUserHover: boolean;
  onHoverSuppressionEnd: () => void;
  onClose?: () => void;
  onToggleCollapse: () => void;
  searchActive: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  shortcutHint: string;
  /** Visible and accessible name for the search trigger. */
  searchLabel?: string;
  searchTriggerRef: RefObject<HTMLButtonElement | null>;
  searchFieldRef: RefObject<HTMLDivElement | null>;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onActivateSearch: () => void;
  onDeactivateSearch: (restoreFocus: boolean) => void;
}) {
  return (
      <div className="flex w-full shrink-0 flex-col gap-1">
        <div
          className={cn(
            "flex w-full items-center gap-2",
            collapsed ? "flex-col justify-center" : "min-h-11",
          )}
        >
          <div
            className={cn(
              "min-w-0",
              collapsed ? "flex w-full justify-center" : "flex-1",
              // The built-in user menu has no inner padding of its own.
              !collapsed && !topSlot && "px-2",
            )}
          >
            {topSlot ? (
              <div className="w-full min-w-0">{topSlot}</div>
            ) : (
              <DashboardUserMenu
                collapsed={collapsed}
                suppressHover={suppressUserHover}
                onHoverSuppressionEnd={() => onHoverSuppressionEnd()}
                avatarClassName={flat ? "bg-sidebar-accent" : undefined}
              />
            )}
          </div>
          {mobile ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Close sidebar"
              onClick={onClose}
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Toggle sidebar"
              aria-expanded={!collapsed}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={onToggleCollapse}
              className="size-9 shrink-0 text-muted-foreground hover:text-foreground"
            >
              <SidebarTriggerIcon collapsed={collapsed} />
            </Button>
          )}
        </div>

        {/* Quick search */}
        {!flat &&
          (searchActive && !collapsed ? (
            <div
              ref={searchFieldRef}
              className="flex h-8 w-full items-center gap-2 rounded-lg bg-sidebar-accent px-2 ring-2 ring-inset ring-sidebar-ring/40"
            >
              <Search
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
              <input
                ref={searchInputRef}
                type="search"
                aria-label="Filter navigation"
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    onDeactivateSearch(true);
                  }
                }}
                placeholder="Search navigation…"
                className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
              <CloseButton
                size="2xs"
                aria-label="Clear navigation search"
                onClick={() => onDeactivateSearch(true)}
                className="bg-sidebar-accent"
              />
            </div>
          ) : (
            <button
              ref={searchTriggerRef}
              type="button"
              aria-label={searchLabel}
              title={collapsed ? searchLabel : undefined}
              onClick={onActivateSearch}
              className={cn(
                "flex h-8 w-full cursor-pointer items-center rounded-lg bg-sidebar-accent px-2 text-muted-foreground",
                "transition-[background-color,color] shell-sidebar-motion hover:bg-sidebar-accent/70 hover:text-foreground",
                collapsed ? "gap-0" : "gap-2",
              )}
            >
              <Search className="size-4 shrink-0" aria-hidden />
              <Collapsible collapsed={collapsed} className="flex-1">
                <span className="flex w-full min-w-0 items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{searchLabel}</span>
                  <span className="shrink-0 text-xs">{shortcutHint}</span>
                </span>
              </Collapsible>
            </button>
          ))}
      </div>
  );
}
