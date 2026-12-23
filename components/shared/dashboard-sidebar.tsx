"use client";

import {
  useCallback,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SettingsModal } from "./settings-modal";

/**
 * Collapsible navigation panel with two presentations:
 *
 * - Panel (default): expanded 264px wide with p 12, radius/3xl (24px), a white
 *   1px border, elevation shadow, and secondary bg; collapsed 60px wide
 *   (36px icon items + 12px padding).
 * - Inset (`inset`): a seamless rail on the shell frame with a constant 8px
 *   padding. Expanded 264px, collapsed 52px (8px padding + a 36px icon
 *   column). Rows stay left-anchored while the rail narrows, so icons hold
 *   their x instead of sliding.
 *
 * The two states morph into each other: only the panel width animates (plus a
 * cheap opacity fade on labels / badges / kbd), so the collapse never pays for
 * per-label width or filter transitions.
 */

import { GroupedNavRows, NavRows } from "./dashboard-sidebar-nav-rows";
import {
  NavItem,
} from "./dashboard-sidebar-nav-item";
import {
  DASHBOARD_NAV,
  type DashboardNavGroup,
  type DashboardNavItem,
  type DashboardNavKey,
} from "./dashboard-sidebar-shared";

import { useSidebarSearch } from "./use-sidebar-search";
import { DashboardSidebarHeader } from "./dashboard-sidebar-header";
import { DashboardSidebarFooter } from "./dashboard-sidebar-footer";

export type { DashboardNavGroup, DashboardNavItem } from "./dashboard-sidebar-shared";

export function DashboardSidebar({
  mobile = false,
  onClose,
  fluid = false,
  selected = "home",
  items = DASHBOARD_NAV,
  groups,
  flat = false,
  inset = false,
  className,
  topSlot,
  bottomSlot,
  settingsHref,
  hideSecondaryNav = false,
  onQuickSearch,
  backLink,
}: {
  /** Rendered inside the mobile drawer: always expanded, close button instead of collapse. */
  mobile?: boolean;
  onClose?: () => void;
  /** Expanded width fills its container below `lg` instead of the fixed
   *  264px rail (e.g. the landing page, where the sidebar isn't in a drawer).
   *  Collapsed width stays the fixed rail at every breakpoint — the whole
   *  point of collapsing is to shrink, so it must never get overridden back
   *  to full width. */
  fluid?: boolean;
  /** Which nav item shows the selected (filled) state. */
  selected?: DashboardNavKey;
  /** Primary navigation rows. The Pro dashboard's set unless a screen brings its own. */
  items?: DashboardNavItem[];
  /** Grouped navigation sections (e.g. User / Business / Other). Takes precedence over `items` when provided. */
  groups?: DashboardNavGroup[];
  /** Removes the floating panel treatment for a sidebar revealed beneath mobile content. */
  flat?: boolean;
  /**
   * Inset-app-shell rail: seamless frame background, 8px edge padding, and a
   * tight icon rail. The rail size is tuned here once; callers only place it.
   */
  inset?: boolean;
  className?: string;
  /** Replaces the demo business switcher at the top (e.g. with a business switcher). */
  topSlot?: ReactNode;
  /** Replaces the demo team card at the bottom (e.g. with the app user menu). */
  bottomSlot?: ReactNode;
  /** When provided, the Settings row links here instead of opening the demo SettingsModal. */
  settingsHref?: string;
  /** Hides the Settings row (e.g. inside the settings shell, which owns its own nav). */
  hideSecondaryNav?: boolean;
  /**
   * When provided, the Search row opens the global record search dialog
   * instead of filtering nav items.
   */
  onQuickSearch?: () => void;
  /**
   * Optional back row rendered above the navigation (e.g. settings →
   * business home). Collapses to the arrow on the icon rail.
   */
  backLink?: { href: string; label: string };
} = {}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const {
    activateSearch,
    collapsed,
    collapsedState,
    deactivateSearch,
    matches,
    normalizedQuery,
    query,
    searchActive,
    searchFieldRef,
    searchInputRef,
    searchTriggerRef,
    secondaryMatch,
    setCollapsed,
    setQuery,
    setSuppressUserHover,
    shortcutHint,
    suppressUserHover,
  } = useSidebarSearch({ mobile, onQuickSearch });
  // The inset presentation belongs to the desktop shell; the mobile drawer
  // keeps the panel's padding and nav inset.
  const railInset = inset && !mobile;

  const handleToggleCollapse = useCallback(() => {
    const isExpanding = collapsedState;
    if (!isExpanding) deactivateSearch(false);
    setCollapsed(!collapsedState);
    setSuppressUserHover(isExpanding);
  }, [collapsedState, deactivateSearch, setCollapsed, setSuppressUserHover]);

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        "group/sidebar flex h-full shrink-0 flex-col overflow-hidden",
        flat
          ? "bg-background"
          : railInset
            ? // The inset shell uses one frame colour; the rail has no border,
              // panel fill, rounding, or shadow of its own.
              "bg-shell-frame"
            : // Flush to the screen's left edge: no left border or inset gap,
              // with rounding kept only on the top-right/bottom-right corners.
              // Depth comes from the sidebar surface + border + elevation shadow
              // (all flip in dark mode via CSS vars), matching the reference rail.
              "rounded-l-none rounded-r-3xl border border-l-0 border-sidebar-border bg-sidebar shadow-[var(--surface-shadow-md)]",
        "transition-[width] shell-sidebar-motion",
        collapsed
          ? railInset
            ? // 8px frame padding + the 36px icon column. Collapsed rows are
              // left-anchored (never re-centered) so icons hold their x while
              // the rail animates.
              "w-[3.25rem] p-2"
            : // Collapsed panel rail keeps the 60px spec: 1px border + 11px
              // padding on each side leaves an exactly 36px column.
              "w-[3.75rem] px-[0.6875rem] py-3"
          : mobile || fluid
            ? railInset
              ? "w-full p-2"
              : // The fullscreen mobile drawer keeps the same 8px inset as the
                // desktop rail so search, nav, and footer rows share one edge.
                "w-full p-2 lg:w-(--sidebar-rail-width)"
            : railInset
              ? "w-(--sidebar-rail-width) p-2"
              : "w-(--sidebar-rail-width) p-3",
        className,
      )}
    >
      <DashboardSidebarHeader
        collapsed={collapsed}
        flat={flat}
        mobile={mobile}
        onActivateSearch={activateSearch}
        onClose={onClose}
        onDeactivateSearch={deactivateSearch}
        onHoverSuppressionEnd={() => setSuppressUserHover(false)}
        onQueryChange={setQuery}
        onToggleCollapse={handleToggleCollapse}
        query={query}
        searchActive={searchActive}
        searchFieldRef={searchFieldRef}
        searchInputRef={searchInputRef}
        searchTriggerRef={searchTriggerRef}
        shortcutHint={shortcutHint}
        searchLabel={onQuickSearch ? undefined : "Search navigation"}
        suppressUserHover={suppressUserHover}
        topSlot={topSlot}
      />

      {/* Primary nav scroller — the only scroll region in the rail. The
          header (switcher + search) above and the footer below stay pinned
          while this scrolls. `overflow-y: auto` forces the x axis to clip
          too, so padding moves the clip edge out and the matching negative
          margin borrows that space back from the rail's own padding,
          leaving every child exactly where it was (this keeps the selected
          item's 1px ring and focus rings unclipped). */}
      <div
        className="-mx-2 flex min-h-0 w-[calc(100%+1rem)] flex-1 flex-col overflow-y-auto px-2 py-2 [scrollbar-width:none]"
      >
        {/* Back row (e.g. settings → business home). Sits above the group
            sections, matching the settings rail’s header treatment. */}
        {backLink ? (
          <div className="mb-1 flex w-full shrink-0">
            <NavItem
              icon={ArrowLeft}
              label={backLink.label}
              href={backLink.href}
              collapsed={collapsed}
              inset={railInset}
            />
          </div>
        ) : null}

        {/* Primary nav. Rows span the scroller width in every presentation,
            so their icons line up with the search row above; collapsed rows
            stay left-anchored instead of re-centering. */}
        <nav
          aria-label="Primary"
          className={cn(
            "flex w-full flex-col gap-0.5",
            collapsed && "items-start",
          )}
        >
          {groups && groups.length > 0 ? (
            <GroupedNavRows
              groups={groups}
              query={normalizedQuery}
              selected={selected}
              collapsed={collapsed}
              inset={railInset}
              secondaryMatch={secondaryMatch}
            />
          ) : (
            <NavRows
              items={items}
              query={normalizedQuery}
              selected={selected}
              collapsed={collapsed}
              inset={railInset}
              secondaryMatch={secondaryMatch}
            />
          )}
        </nav>
      </div>

      <DashboardSidebarFooter
        bottomSlot={bottomSlot}
        collapsed={collapsed}
        flat={flat}
        hideSecondaryNav={hideSecondaryNav}
        matches={matches}
        onOpenSettings={() => setSettingsOpen(true)}
        railInset={railInset}
        settingsHref={settingsHref}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        planArtSrc="/templates/settings-plan-art.png"
      />
    </aside>
  );
}
