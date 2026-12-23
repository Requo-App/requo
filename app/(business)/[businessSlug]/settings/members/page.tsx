import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { FeatureGate } from "@/features/entitlements";
import {
  getBusinessInviteLinkForBusiness,
  getBusinessMembersSettingsForBusiness,
} from "@/features/business-members/queries";
import { getBusinessBillingOverview } from "@/features/billing/queries";
import {
  cancelBusinessMemberInviteAction,
  createBusinessMemberInviteAction,
  getOrCreateBusinessInviteLinkAction,
  regenerateBusinessInviteLinkAction,
  removeBusinessMemberAction,
  updateBusinessMemberRoleAction,
} from "@/features/business-members/actions";
import {
  BusinessMembersManager,
  MembersStaticFallback,
} from "@/features/business-members/components/business-members-manager";
import { canManageBusinessAdministration } from "@/lib/business-members";
import { isMemberInviteEmailAvailable } from "@/lib/env";
import { createNoIndexMetadata } from "@/lib/seo/site";
import { getBusinessSettingsPageContext } from "../_lib/page-context";

export const metadata: Metadata = createNoIndexMetadata({
  title: "Members",
  description: "Invite and manage team members for this business.",
});

export const instant = true;

/**
 * Members settings page — static shell paints instantly.
 *
 * The section title and description are static (like other settings
 * sections); only the member list, which needs DB values, streams behind
 * a static-look fallback. All dynamic reads (params,
 * getBusinessSettingsPageContext, queries) resolve inside the
 * Suspense-wrapped child server component. Same fallback as loading.tsx
 * so hard load and client navigation show identical regions.
 */
export default function BusinessMembersSettingsPage({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <MembersSettingsHeading />
      <Suspense fallback={<MembersStaticFallback />}>
        <MembersRegion params={params} />
      </Suspense>
    </div>
  );
}

/** Static preview shown behind the Business-plan gate (no member data). */
function MembersPreviewStatic() {
  const rows = [
    { name: "Jordan Rivera", email: "jordan@yourbusiness.com", role: "Owner" },
    { name: "Sam Lee", email: "sam@yourbusiness.com", role: "Admin" },
    { name: "Priya Nair", email: "priya@yourbusiness.com", role: "Member" },
  ];

  return (
    <div className="flex flex-col" aria-hidden="true">
      <div className="hidden grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,0.8fr)_auto] items-center gap-4 border-b border-border py-2 md:grid">
        <span className="meta-label">Name</span>
        <span className="meta-label">Email</span>
        <span className="meta-label">Role</span>
        <span />
      </div>
      {rows.map((row) => (
        <div
          className="flex items-center gap-3 border-b border-border py-3"
          key={row.email}
        >
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
            {row.name.split(" ").map((part) => part[0]).join("")}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{row.name}</p>
            <p className="truncate text-xs text-muted-foreground">{row.email}</p>
          </div>
          <span className="hidden shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground md:inline-block">
            {row.role}
          </span>
        </div>
      ))}
    </div>
  );
}

export function MembersSettingsHeading() {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-sm font-semibold tracking-tight text-foreground">
        Manage Members
      </h2>
      <p className="text-sm leading-6 text-muted-foreground">
        Manage the members of this business here.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Suspense-wrapped async child server component
// ---------------------------------------------------------------------------

async function MembersRegion({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}) {
  const { businessSlug } = await params;
  const { user, businessContext } = await getBusinessSettingsPageContext(businessSlug);
  const canManage = canManageBusinessAdministration(businessContext.role);

  // Get billing overview for upgrade action
  const billingOverview = await getBusinessBillingOverview(
    businessContext.business.id,
  ).catch(() => null);

  const [view, inviteLink] = await Promise.all([
    getBusinessMembersSettingsForBusiness(
      businessContext.business.id,
      user.id,
    ),
    canManage
      ? getBusinessInviteLinkForBusiness(businessContext.business.id)
      : Promise.resolve(null),
  ]);

  if (!view) {
    notFound();
  }

  return (
    <FeatureGate
      feature="members"
      plan={businessContext.business.plan}
      previewContent={<MembersPreviewStatic />}
      variant="page"
      upgradeAction={
        billingOverview
          ? {
              userId: user.id,
              businessId: businessContext.business.id,
              businessSlug: businessContext.business.slug,
              currentPlan: billingOverview.currentPlan,
            }
          : undefined
      }
    >
      <BusinessMembersManager
        view={view}
        plan={businessContext.business.plan}
        inviteLinkToken={inviteLink?.token ?? null}
        emailAvailable={isMemberInviteEmailAvailable}
        cancelInviteAction={cancelBusinessMemberInviteAction}
        createInviteAction={createBusinessMemberInviteAction}
        removeMemberAction={removeBusinessMemberAction}
        updateRoleAction={updateBusinessMemberRoleAction}
        getOrCreateInviteLinkAction={getOrCreateBusinessInviteLinkAction}
        regenerateInviteLinkAction={regenerateBusinessInviteLinkAction}
        readOnly={!canManage}
      />
    </FeatureGate>
  );
}
