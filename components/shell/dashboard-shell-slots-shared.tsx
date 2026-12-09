"use client";

/** Shared pieces for the dashboard shell slots: membership list, switcher logo URLs, sign-out redirect, initials. */

import { useState } from "react";
import {
  Check,
  ChevronDown,
  Lock,
} from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";
import type { BusinessContext } from "@/lib/db/business-access";
import { BusinessAvatar } from "@/components/shared/business-avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  getBusinessHomePath,
} from "@/features/businesses/routes";

export function redirectToLogin() {
  // Clear the authenticated App Router state after sign-out with a full navigation.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/login");
}

/* -------------------------------------------------------------------------- */
/*  Business Switcher                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Versioned logo URL for switcher avatars. The `v` param busts the browser
 * cache the moment a new logo is saved (businesses.updatedAt changes on every
 * settings save) and lets the logo routes serve immutable caching.
 */
export function getSwitcherLogoUrl(
  basePath: string,
  business: Pick<BusinessContext["business"], "logoStoragePath" | "updatedAt">,
) {
  if (!business.logoStoragePath) {
    return null;
  }

  return `${basePath}?v=${business.updatedAt.getTime()}`;
}

/** Businesses shown before the switcher list expands. */
export const BUSINESS_LIST_PREVIEW_COUNT = 3;
/**
 * Rows that fit inside the expanded list before it scrolls. The list renders
 * every membership; this is only the viewport height cap.
 */
export const BUSINESS_LIST_VISIBLE_ROWS = 10;

/**
 * Membership rows shared by the desktop and mobile business switchers.
 *
 * Three businesses show by default. The expander reveals the rest of the list
 * inside a viewport capped at ten rows, so larger accounts scroll instead of
 * growing the menu past the screen.
 */
export function BusinessMembershipList({
  memberships,
  currentBusinessId,
  onNavigate,
}: {
  memberships: BusinessContext[];
  currentBusinessId: string;
  onNavigate?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const canExpand = memberships.length > BUSINESS_LIST_PREVIEW_COUNT;
  const scrolls = expanded && memberships.length > BUSINESS_LIST_VISIBLE_ROWS;
  const previewMemberships = memberships.slice(0, BUSINESS_LIST_PREVIEW_COUNT);
  const extraMemberships = memberships.slice(BUSINESS_LIST_PREVIEW_COUNT);

  function renderMembership(membership: BusinessContext) {
    const isCurrent = membership.business.id === currentBusinessId;

    return (
      <DropdownMenuItem asChild key={membership.membershipId}>
        <Link
          href={getBusinessHomePath(membership.business.slug)}
          prefetch={true}
          onClick={onNavigate}
        >
          <BusinessAvatar
            name={membership.business.name}
            logoUrl={getSwitcherLogoUrl(
              `/api/business/${membership.business.slug}/logo`,
              membership.business,
            )}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">
              {membership.business.name}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              /{membership.business.slug}
            </p>
          </div>
          <span className="meta-label">{membership.role}</span>
          {membership.business.recordState === "locked" ? (
            <Badge variant="outline" className="gap-1">
              <Lock className="size-3" />
              Locked
            </Badge>
          ) : null}
          {isCurrent ? <Check className="size-4 text-primary-ink" /> : null}
        </Link>
      </DropdownMenuItem>
    );
  }

  return (
    <DropdownMenuGroup>
      <div
        className={cn(
          "flex flex-col",
          // Ten 3.25rem rows; the list still renders every membership.
          scrolls && "max-h-[32.5rem] overflow-y-auto overscroll-contain",
        )}
      >
        {previewMemberships.map(renderMembership)}
        {canExpand ? (
          <div
            // The accordion animates the row height while `inert` keeps the
            // collapsed links out of the tab order and the a11y tree.
            inert={expanded ? undefined : true}
            className={cn(
              "grid transition-[grid-template-rows] [transition-duration:var(--motion-duration-base)] [transition-timing-function:var(--motion-ease-standard)]",
              expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
          >
            <div className="flex min-h-0 flex-col overflow-hidden">
              {extraMemberships.map(renderMembership)}
            </div>
          </div>
        ) : null}
      </div>
      {canExpand ? (
        <DropdownMenuItem
          className="min-h-8 justify-center gap-1.5 text-xs font-medium text-muted-foreground"
          onSelect={(event) => {
            event.preventDefault();
            setExpanded((value) => !value);
          }}
        >
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-3.5 transition-transform [transition-duration:var(--motion-duration-fast)] [transition-timing-function:var(--motion-ease-standard)]",
              expanded && "rotate-180",
            )}
          />
          {expanded ? "Show fewer businesses" : `Show all ${memberships.length} businesses`}
        </DropdownMenuItem>
      ) : null}
    </DropdownMenuGroup>
  );
}

export function getInitials(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((segment) => segment[0]?.toUpperCase())
    .join("");
}
