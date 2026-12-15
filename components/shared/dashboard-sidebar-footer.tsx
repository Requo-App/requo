"use client";

import type { ReactNode } from "react";
import { Settings } from "lucide-react";

import { cn } from "@/lib/utils";

import { DashboardTeamMenu } from "./dashboard-team-menu";
import { NavItem } from "./dashboard-sidebar-nav-item";

/** Sidebar footer: pinned Settings row and team card / bottom slot. */
export function DashboardSidebarFooter({
  collapsed,
  railInset,
  flat,
  hideSecondaryNav,
  settingsHref,
  matches,
  onOpenSettings,
  bottomSlot,
}: {
  collapsed: boolean;
  railInset: boolean;
  flat: boolean;
  hideSecondaryNav: boolean;
  settingsHref?: string;
  matches: (label: string) => boolean;
  onOpenSettings: () => void;
  bottomSlot?: ReactNode;
}) {
  return (
      <div
        className={cn(
          "mt-auto flex w-full shrink-0 flex-col gap-2",
          collapsed && "items-start",
        )}
      >
        {/* Settings stays pinned to the bottom of the nav column. */}
        {hideSecondaryNav ? null : (
          <nav
            className={cn(
              "flex w-full flex-col gap-1",
              collapsed && "items-start",
            )}
          >
            {matches("Settings") &&
              (settingsHref ? (
                <NavItem
                  icon={Settings}
                  label="Settings"
                  collapsed={collapsed}
                  inset={railInset}
                  href={settingsHref}
                />
              ) : (
                <NavItem
                  icon={Settings}
                  label="Settings"
                  collapsed={collapsed}
                  inset={railInset}
                  onClick={onOpenSettings}
                />
              ))}
          </nav>
        )}

        {/* Team card → opens the profile menu next to the sidebar. Stays
            mounted when collapsed: expanded-only rows hide via
            `group-data-[collapsed=true]/sidebar`, avatar-only collapsed
            triggers do the reverse. */}
        {bottomSlot ? (
          <div
            className={cn(
              "w-full min-w-0",
              collapsed && "flex w-9 justify-center",
            )}
          >
            {bottomSlot}
          </div>
        ) : (
          <div className="flex w-full flex-col gap-2">
            <div
              aria-hidden="true"
              className="w-full border-t border-sidebar-border group-data-[collapsed=true]/sidebar:hidden"
            />
            <DashboardTeamMenu
              collapsed={collapsed}
              className={flat ? "!bg-sidebar-accent" : undefined}
            />
          </div>
        )}
      </div>
  );
}
