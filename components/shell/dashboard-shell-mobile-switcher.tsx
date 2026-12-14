"use client";

/** Mobile business switcher slot. */

import { useState } from "react";
import {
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
/* -------------------------------------------------------------------------- */
/*  Mobile Top Bar Controls                                                    */
/* -------------------------------------------------------------------------- */

export function MobileBusinessSwitcher({
  currentBusiness,
  memberships,
  businessQuota,
  userId,
  billingCurrency,
  isTrialing = false,
  qrPh,
}: {
  currentBusiness: BusinessContext;
  memberships: BusinessContext[];
  businessQuota: BusinessQuotaSnapshot;
  userId: string;
  /** Subscription currency for plan prices; falls back to the quote currency. */
  billingCurrency?: BillingCurrency;
  /** The business is inside its Pro trial and still needs a subscription. */
  isTrialing?: boolean;
  /** QR Ph availability for plan sheets opened from this switcher. */
  qrPh?: PaymongoEligibility;
}) {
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

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <button
            className="motion-press flex size-8 shrink-0 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            aria-label="Switch business"
            type="button"
          >
            <BusinessAvatar
              name={business.name}
              logoUrl={getSwitcherLogoUrl("/api/business/logo", business)}
              loading="eager"
            />
          </button>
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
          />
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            {businessQuota.allowed || isSelfHosted ? (
              <DropdownMenuItem asChild>
                <Link href="/new" prefetch={true}>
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
              >
                <Settings2 data-icon="inline-start" />
                Business settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link
                href={getBusinessSettingsPath(business.slug, "profile")}
                prefetch={true}
              >
                <User data-icon="inline-start" />
                Account settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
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

