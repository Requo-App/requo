"use client";

/** Desktop business switcher slot. */

import { useState } from "react";
import {
  ChevronsUpDown,
  Plus,
  Settings2,
  User,
  UserPlus,
} from "lucide-react";
import Link from "next/link";

import { useIsSelfHostedDeployment } from "@/components/providers/deployment-mode-provider";
import { isBillingCurrency } from "@/lib/billing/currencies";
import type { BillingCurrency } from "@/lib/billing/types";
import type { BusinessContext } from "@/lib/db/business-access";
import type { BusinessQuotaSnapshot } from "@/features/businesses/types";
import { BusinessAvatar } from "@/components/shared/business-avatar";
import { PlanBadge } from "@/components/shared/plan-badge";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useSidebar,
} from "@/components/ui/sidebar";
import { useBusinessCheckout } from "@/features/billing/components/business-checkout-provider";
import { UpgradeButton } from "@/features/billing/components/upgrade-button";
import type { PaymongoEligibility } from "@/lib/billing/paymongo-eligibility";
import {
  getBusinessSettingsPath,
} from "@/features/businesses/routes";
import { InviteMemberDialog } from "@/features/business-members/components/business-members-manager";
import { createBusinessMemberInviteAction } from "@/features/business-members/actions";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import type { BusinessMemberAssignableRole } from "@/lib/business-members";
import {
  BusinessMembershipList,
  getSwitcherLogoUrl,
} from "./dashboard-shell-slots-shared";
export function BusinessSwitcher({
  currentBusiness,
  memberships,
  businessQuota,
  userId,
  compact = false,
  billingCurrency,
  isTrialing = false,
  qrPh,
}: {
  currentBusiness: BusinessContext;
  memberships: BusinessContext[];
  businessQuota: BusinessQuotaSnapshot;
  userId: string;
  /** Compact single-row trigger (avatar + name + chevron) for the BoardUI sidebar. */
  compact?: boolean;
  /** Subscription currency for plan prices; falls back to the quote currency. */
  billingCurrency?: BillingCurrency;
  /** The business is inside its Pro trial and still needs a subscription. */
  isTrialing?: boolean;
  /** QR Ph availability for plan sheets opened from this switcher. */
  qrPh?: PaymongoEligibility;
}) {
  const { isMobile, setOpenMobile } = useSidebar();
  const businessCheckout = useBusinessCheckout();
  const isSelfHosted = useIsSelfHostedDeployment();
  const [menuOpen, setMenuOpen] = useState(false);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<BusinessMemberAssignableRole>("staff");
  const [, inviteFormAction, isInvitePending] = useActionStateWithSonner(
    createBusinessMemberInviteAction,
    {},
  );

  const liveplan =
    businessCheckout?.businessId === currentBusiness.business.id
      ? businessCheckout.currentPlan
      : null;

  const business =
    liveplan && liveplan !== currentBusiness.business.plan
      ? { ...currentBusiness.business, plan: liveplan }
      : currentBusiness.business;

  const shellMemberships = liveplan
    ? memberships.map((membership) =>
        membership.business.id === business.id
          ? { ...membership, business: { ...membership.business, plan: liveplan } }
          : membership,
      )
    : memberships;

  const upgradeCurrency =
    billingCurrency ??
    (isBillingCurrency(business.defaultCurrency)
      ? business.defaultCurrency
      : "USD");

  function closeMobileSidebar() {
    if (isMobile) {
      setOpenMobile(false);
    }
  }

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
        {compact ? (
          <button
            className="group/business-switcher flex h-8 w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2 text-left transition-[background-color,color] shell-sidebar-motion hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent group-data-[collapsed=true]/sidebar:size-9 group-data-[collapsed=true]/sidebar:shrink-0 group-data-[collapsed=true]/sidebar:justify-center group-data-[collapsed=true]/sidebar:gap-0 group-data-[collapsed=true]/sidebar:rounded-lg group-data-[collapsed=true]/sidebar:px-0"
            data-tour="business-switcher"
            type="button"
            aria-label={`Switch business — current business ${business.name}`}
            title={business.name}
          >
            <BusinessAvatar
              name={business.name}
              logoUrl={getSwitcherLogoUrl("/api/business/logo", business)}
              loading="eager"
              size="xs"
              className="shrink-0"
            />
            <span
              className="min-w-0 flex-1 truncate text-sm font-semibold text-sidebar-foreground group-data-[collapsed=true]/sidebar:hidden"
              title={business.name}
            >
              {business.name}
            </span>
            {isSelfHosted ? null : (
              <PlanBadge
                plan={business.plan}
                size="sm"
                className="group-data-[collapsed=true]/sidebar:hidden"
              />
            )}
            <span
              aria-hidden="true"
              className="flex size-4 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors group-data-[state=open]/business-switcher:text-sidebar-foreground group-data-[collapsed=true]/sidebar:hidden"
            >
              <ChevronsUpDown className="size-4" />
            </span>
          </button>
        ) : (
        <button
          className="group/business-switcher control-surface w-full rounded-xl border p-3.5 text-left transition-[background-color,border-color,box-shadow,transform] [transition-duration:var(--motion-duration-fast)] [transition-timing-function:var(--motion-ease-standard)] hover:bg-[var(--control-bg-hover)] data-[state=open]:bg-[var(--control-bg-hover)] data-[state=open]:shadow-[var(--control-shadow-hover)] group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:rounded-lg group-data-[collapsible=icon]:border-none group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:shadow-none hover:group-data-[collapsible=icon]:bg-sidebar-accent"
          data-tour="business-switcher"
          type="button"
        >
          <div className="flex items-start gap-3.5 group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:justify-center">
            <BusinessAvatar
              name={business.name}
              logoUrl={getSwitcherLogoUrl("/api/business/logo", business)}
              className="size-14 rounded-xl border-sidebar-border shadow-[inset_0_1px_0_var(--surface-highlight)] [&_[data-slot=avatar-image]]:rounded-xl [&_[data-slot=avatar-fallback]]:rounded-xl [&_[data-slot=avatar-fallback]]:text-sm [&_[data-slot=avatar-fallback]]:text-sidebar-foreground group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:rounded-lg [&_[data-slot=avatar-image]]:group-data-[collapsible=icon]:rounded-lg [&_[data-slot=avatar-fallback]]:group-data-[collapsible=icon]:rounded-lg [&_[data-slot=avatar-fallback]]:group-data-[collapsible=icon]:text-xs"
            />
            <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
              <div className="flex items-center justify-between gap-3">
                <p className="meta-label text-sidebar-foreground/60">Business</p>
                <ChevronsUpDown className="size-4 text-muted-foreground transition-transform [transition-duration:var(--motion-duration-fast)] [transition-timing-function:var(--motion-ease-standard)] group-data-[state=open]/business-switcher:rotate-180" />
              </div>
              <p className="mt-2 truncate text-sm font-semibold text-sidebar-foreground">
                {business.name}
              </p>
              <p className="mt-1 truncate text-sm text-muted-foreground">
                /{business.slug}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 group-data-[collapsible=icon]:hidden">
            {isSelfHosted ? null : <PlanBadge plan={business.plan} />}
            <Badge
              className="text-sidebar-foreground"
              variant="outline"
            >
              {business.defaultCurrency}
            </Badge>
          </div>
        </button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-[min(18rem,calc(100vw-2rem))] rounded-xl"
      >
        <DropdownMenuLabel className="px-2 py-2.5">
          Switch business
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <BusinessMembershipList
          memberships={shellMemberships}
          currentBusinessId={currentBusiness.business.id}
          onNavigate={closeMobileSidebar}
        />
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {businessQuota.allowed || isSelfHosted ? (
            <DropdownMenuItem asChild>
              <Link href="/new" onClick={closeMobileSidebar} prefetch={true}>
                <Plus data-icon="inline-start" />
                New business
              </Link>
            </DropdownMenuItem>
          ) : (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5">
              <span className="flex items-center gap-2 text-sm text-muted-foreground opacity-60">
                <Plus data-icon="inline-start" className="size-4" />
                Limit reached ({businessQuota.current}/{businessQuota.limit})
              </span>
              <UpgradeButton
                businessId={business.id}
                businessSlug={business.slug}
                currency={upgradeCurrency}
                currentPlan={business.plan}
                isTrialing={isTrialing}
                onOpen={() => setMenuOpen(false)}
                qrPh={qrPh}
                size="sm"
                userId={userId}
              >
                Upgrade
              </UpgradeButton>
            </div>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link
              href={getBusinessSettingsPath(business.slug, "general")}
              prefetch={true}
              onClick={closeMobileSidebar}
            >
              <Settings2 data-icon="inline-start" />
              Business settings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link
              href={getBusinessSettingsPath(business.slug, "profile")}
              prefetch={true}
              onClick={closeMobileSidebar}
            >
              <User data-icon="inline-start" />
              Account settings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              closeMobileSidebar();
              setInviteOpen(true);
            }}
          >
            <UserPlus data-icon="inline-start" />
            Invite team members
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
      
      <InviteMemberDialog
        email={inviteEmail}
        isPending={isInvitePending}
        onEmailChange={setInviteEmail}
        onOpenChange={setInviteOpen}
        onRoleChange={setInviteRole}
        onSubmit={inviteFormAction}
        open={inviteOpen}
        role={inviteRole}
      />
    </>
  );
}

