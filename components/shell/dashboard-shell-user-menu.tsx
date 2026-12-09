"use client";

/** Dashboard user menu slot (appearance, settings, sign-out). */

import { useState, useTransition } from "react";
import {
  BriefcaseBusiness,
  LogOut,
  Settings2,
  User,
} from "lucide-react";
import Link from "next/link";

import { useIsSelfHostedDeployment } from "@/components/providers/deployment-mode-provider";
import { authClient } from "@/lib/auth/client";
import { isBillingCurrency } from "@/lib/billing/currencies";
import { getDisplayFirstName } from "@/features/account/name";
import { AppearanceMenuSubmenu } from "@/features/theme/components/appearance-menu";
import { clearPersistedThemePreference } from "@/features/theme/persistence";
import { themeUserStorageKey } from "@/features/theme/types";
import { canManageOperationalBusinessSettings } from "@/lib/business-members";
import type { BusinessContext } from "@/lib/db/business-access";
import { PlanBadge } from "@/components/shared/plan-badge";
import { ChevronDownSmall } from "@/components/shared/chevrons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { UpgradeButton } from "@/features/billing/components/upgrade-button";
import type { PaymongoEligibility } from "@/lib/billing/paymongo-eligibility";
import {
  getBusinessSettingsPath,
} from "@/features/businesses/routes";
import { getDefaultBusinessSettingsPath } from "@/features/settings/navigation";
import { getInitials, redirectToLogin } from "./dashboard-shell-slots-shared";
/* -------------------------------------------------------------------------- */
/*  User Menu                                                                  */
/* -------------------------------------------------------------------------- */

export function DashboardUserMenu({
  user,
  businessRole,
  businessSlug,
  plan,
  businessId,
  currency,
  isTrialing = false,
  qrPh,
}: {
  user: {
    id: string;
    email: string;
    name: string;
    avatarSrc: string | null;
  };
  businessRole: BusinessContext["role"];
  businessSlug: string;
  plan: BusinessContext["business"]["plan"];
  businessId: string;
  currency?: string;
  /** The business is inside its Pro trial and still needs a subscription. */
  isTrialing?: boolean;
  /** QR Ph availability for plan sheets opened from this menu. */
  qrPh?: PaymongoEligibility;
}) {
  const [isPending, startTransition] = useTransition();
  const { isMobile, setOpenMobile } = useSidebar();
  const isSelfHosted = useIsSelfHostedDeployment();
  const [menuOpen, setMenuOpen] = useState(false);
  const upgradeCurrency =
    currency && isBillingCurrency(currency) ? currency : "USD";
  const displayName =
    getDisplayFirstName({ fullName: user.name }) || user.name;

  function closeMobileSidebar() {
    if (isMobile) {
      setOpenMobile(false);
    }
  }

  function handleLogout() {
    startTransition(async () => {
      const result = await authClient.signOut();

      if (result.error) {
        return;
      }

      window.localStorage.removeItem(themeUserStorageKey);
      clearPersistedThemePreference();

      redirectToLogin();
    });
  }

  const canOpenBusinessSettings =
    canManageOperationalBusinessSettings(businessRole);
  const businessSettingsHref = getDefaultBusinessSettingsPath(
    businessSlug,
    businessRole,
  );

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu onOpenChange={setMenuOpen} open={menuOpen}>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              className="group/user-menu h-auto cursor-pointer justify-between rounded-xl border-2 border-transparent bg-sidebar-accent py-2 pr-3 pl-2.5 shell-sidebar-motion hover:border-sidebar-border hover:bg-sidebar-accent group-data-[collapsed=true]/sidebar:h-9 group-data-[collapsed=true]/sidebar:w-9 group-data-[collapsed=true]/sidebar:justify-center group-data-[collapsed=true]/sidebar:gap-0 group-data-[collapsed=true]/sidebar:rounded-full group-data-[collapsed=true]/sidebar:border-transparent group-data-[collapsed=true]/sidebar:bg-transparent group-data-[collapsed=true]/sidebar:p-0 data-[state=open]:border-sidebar-border data-[state=open]:bg-sidebar-accent"
              size="lg"
              tooltip={displayName}
            >
              <Avatar className="shrink-0 rounded-full border-0 bg-transparent">
                {user.avatarSrc ? (
                  <AvatarImage alt={`${displayName} avatar`} src={user.avatarSrc} loading="lazy" decoding="async" fetchPriority="low" />
                ) : null}
                <AvatarFallback className="border-0 bg-transparent text-foreground">
                  {getInitials(displayName)}
                </AvatarFallback>
              </Avatar>
              <span className="flex min-w-0 max-w-full flex-1 items-center gap-2 overflow-hidden whitespace-nowrap opacity-100 transition-[max-width,opacity] shell-sidebar-motion group-data-[collapsed=true]/sidebar:max-w-0 group-data-[collapsed=true]/sidebar:opacity-0">
                <span className="flex min-w-0 flex-1 flex-col items-start justify-center">
                  <span className="w-full truncate text-body-medium text-foreground">
                    {displayName}
                  </span>
                  <span className="w-full truncate text-body-regular text-muted-foreground">
                    {user.email}
                  </span>
                </span>
                <span className="flex size-4 shrink-0 items-center justify-center rounded-xs text-muted-foreground transition-colors group-data-[state=open]/user-menu:text-foreground">
                  <ChevronDownSmall className="size-4 transition-transform [transition-duration:var(--motion-duration-fast)] [transition-timing-function:var(--motion-ease-standard)] group-data-[state=open]/user-menu:rotate-180" />
                </span>
              </span>
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-[min(16rem,calc(100vw-2rem))] rounded-xl"
            onFocusOutside={(event) => {
              // Safari can move focus out of the portaled sheet immediately
              // after a touch open. The mobile nav owns focus while it is
              // up, so do not let a transient focus escape dismiss the menu.
              if (isMobile) event.preventDefault();
            }}
          >
            <DropdownMenuLabel className="px-2 py-2.5">
              <div className="flex items-center gap-3">
                <Avatar className="rounded-lg">
                  {user.avatarSrc ? (
                    <AvatarImage alt={`${displayName} avatar`} src={user.avatarSrc} loading="lazy" decoding="async" fetchPriority="low" />
                  ) : null}
                  <AvatarFallback className="rounded-lg">
                    {getInitials(displayName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {displayName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {user.email}
                  </p>
                </div>
              </div>
            </DropdownMenuLabel>
            {!isSelfHosted && plan !== "business" ? (
              <>
                <div className="px-2 py-1.5">
                  <UpgradeButton
                    className="w-full whitespace-nowrap"
                    currency={upgradeCurrency}
                    currentPlan={plan}
                    isTrialing={isTrialing}
                    onOpen={() => setMenuOpen(false)}
                    qrPh={qrPh}
                    size="sm"
                    variant="outline"
                    userId={user.id}
                    businessId={businessId}
                    businessSlug={businessSlug}
                  />
                </div>
                <DropdownMenuSeparator />
              </>
            ) : (
              <DropdownMenuSeparator />
            )}
            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <Link
                  href={getBusinessSettingsPath(businessSlug, "profile")}
                  prefetch={true}
                  onClick={closeMobileSidebar}
                >
                  <User data-icon="inline-start" />
                  User settings
                </Link>
              </DropdownMenuItem>
              {canOpenBusinessSettings ? (
                <DropdownMenuItem asChild>
                  <Link
                    href={businessSettingsHref}
                    prefetch={true}
                    onClick={closeMobileSidebar}
                  >
                    <Settings2 data-icon="inline-start" />
                    Business settings
                  </Link>
                </DropdownMenuItem>
              ) : null}
              {isSelfHosted ? null : (
                <DropdownMenuItem asChild>
                  <Link
                    href={getBusinessSettingsPath(businessSlug, "billing")}
                    prefetch={true}
                    onClick={closeMobileSidebar}
                  >
                    <BriefcaseBusiness data-icon="inline-start" />
                    Billing
                    <PlanBadge plan={plan} className="ml-auto" />
                  </Link>
                </DropdownMenuItem>
              )}
              <AppearanceMenuSubmenu userId={user.id} />
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={isPending}
              onSelect={(event) => {
                event.preventDefault();
                handleLogout();
              }}
            >
              {isPending ? (
                <>
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                  Signing out...
                </>
              ) : (
                <>
                  <LogOut data-icon="inline-start" />
                  Sign out
                </>
              )}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

