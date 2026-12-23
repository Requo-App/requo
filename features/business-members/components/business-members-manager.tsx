"use client";

import { useMemo, useOptimistic, useState } from "react";
import {
  Search,
  UserPlus,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FeatureGate } from "@/features/entitlements";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  BusinessMemberInviteActionState,
  BusinessMemberAction,
} from "@/features/business-members/action-types";
import type {
  BusinessMemberView,
  BusinessMembersSettingsView,
} from "@/features/business-members/types";
import { getBusinessMemberInvitePath } from "@/features/businesses/routes";
import { useDeferredActionState } from "@/hooks/use-deferred-action-state";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import type { PlanTier } from "@/lib/plans/plans";

import { MemberRow } from "./business-members-manager-member-row";
import { PendingInvitesDialog } from "./business-members-manager-pending-dialog";
import { ManageAccessDialog } from "./business-members-manager-manage-dialog";
import { RemoveMemberDialog } from "./business-members-manager-remove-dialog";
import { InviteMemberDialog } from "./business-members-manager-invite-dialog";
import type {
  AssignableRole,
  InviteAssignableRole,
} from "./business-members-manager-shared";

type MembersManagerProps = {
  view: BusinessMembersSettingsView;
  plan: PlanTier;
  /** Reusable shareable invite-link token, or null when none exists yet. */
  inviteLinkToken: string | null;
  /** Whether invite emails can actually be delivered on this install. */
  emailAvailable?: boolean;
  createInviteAction: BusinessMemberAction;
  cancelInviteAction: BusinessMemberAction;
  updateRoleAction: BusinessMemberAction;
  removeMemberAction: BusinessMemberAction;
  getOrCreateInviteLinkAction: BusinessMemberAction;
  regenerateInviteLinkAction: BusinessMemberAction;
  readOnly?: boolean;
};

const initialState: BusinessMemberInviteActionState = {};

export function BusinessMembersManager({
  view,
  plan,
  inviteLinkToken,
  emailAvailable = true,
  createInviteAction,
  cancelInviteAction,
  updateRoleAction,
  removeMemberAction,
  getOrCreateInviteLinkAction,
  regenerateInviteLinkAction,
  readOnly = false,
}: MembersManagerProps) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteAssignableRole>("staff");
  const [search, setSearch] = useState("");
  const [accessMember, setAccessMember] = useState<BusinessMemberView | null>(
    null,
  );
  const [accessRole, setAccessRole] = useState<AssignableRole>("staff");
  const [removeMember, setRemoveMember] = useState<BusinessMemberView | null>(
    null,
  );

  const [optimisticMembers, setOptimisticMembers] = useOptimistic(
    view.members,
    (
      current,
      action:
        | { type: "remove"; membershipId: string }
        | { type: "updateRole"; membershipId: string; role: AssignableRole }
        | { type: "restore"; members: BusinessMemberView[] },
    ) => {
      if (action.type === "restore") {
        return action.members;
      }
      if (action.type === "remove") {
        return current.filter((member) => member.membershipId !== action.membershipId);
      }

      return current.map((member) =>
        member.membershipId === action.membershipId
          ? { ...member, role: action.role }
          : member,
      );
    },
  );

  const [, inviteFormAction, isInvitePending] =
    useActionStateWithSonner(createInviteAction, initialState);
  const [, cancelInviteFormAction, isCancelInvitePending] =
    useActionStateWithSonner(cancelInviteAction, initialState);
  const [, updateRoleFormAction, isRoleUpdatePending] = useDeferredActionState(
    updateRoleAction,
    initialState,
    {
      onOptimistic: () => {
        if (!accessMember) {
          return;
        }

        setOptimisticMembers({
          type: "updateRole",
          membershipId: accessMember.membershipId,
          role: accessRole,
        });
      },
      onRevert: () => {
        setOptimisticMembers({ type: "restore", members: view.members });
      },
      onSuccess: () => setAccessMember(null),
    },
  );
  const [, removeMemberFormAction, isRemoveMemberPending] = useDeferredActionState(
    removeMemberAction,
    initialState,
    {
      onOptimistic: () => {
        if (!removeMember) {
          return;
        }

        setOptimisticMembers({
          type: "remove",
          membershipId: removeMember.membershipId,
        });
      },
      onRevert: () => {
        setOptimisticMembers({ type: "restore", members: view.members });
      },
      onSuccess: () => setRemoveMember(null),
    },
  );
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const [pendingInvitesOpen, setPendingInvitesOpen] = useState(false);

  const [linkState, linkFormAction, isLinkPending] =
    useActionStateWithSonner(getOrCreateInviteLinkAction, initialState);
  const [regenState, regenFormAction, isRegenPending] =
    useActionStateWithSonner(regenerateInviteLinkAction, initialState);

  const inviteLinkPath =
    regenState.inviteLink ??
    linkState.inviteLink ??
    (inviteLinkToken ? getBusinessMemberInvitePath(inviteLinkToken) : null);
  const inviteLinkUrl = inviteLinkPath ? `${origin}${inviteLinkPath}` : null;
  const isInviteLinkPending = isLinkPending || isRegenPending;

  const filteredMembers = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return optimisticMembers;
    }

    return optimisticMembers.filter(
      (member) =>
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query),
    );
  }, [optimisticMembers, search]);

  const isFiltering = search.trim().length > 0;

  async function copyText(value: string) {
    await navigator.clipboard.writeText(value);
  }

  function openAccessDialog(member: BusinessMemberView) {
    setAccessRole(member.role);
    setAccessMember(member);
  }

  return (
    <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                aria-label="Search team members"
                className="pl-9"
                onChange={(event) => setSearch(event.currentTarget.value)}
                placeholder="Search a team member..."
                type="search"
                value={search}
              />
            </div>
            {!readOnly && view.invites.length ? (
              <Button
                className="shrink-0"
                type="button"
                variant="outline"
                onClick={() => setPendingInvitesOpen(true)}
              >
                {view.invites.length} pending
              </Button>
            ) : null}
            <FeatureGate variant="action" feature="members" plan={plan}>
              <Button
                className="shrink-0"
                type="button"
                onClick={() => setInviteOpen(true)}
                disabled={readOnly}
              >
                <UserPlus data-icon="inline-start" />
                Invite
              </Button>
            </FeatureGate>
          </div>

          {isFiltering ? (
            <p className="text-sm text-muted-foreground" role="status">
              {filteredMembers.length} of {optimisticMembers.length} member
              {optimisticMembers.length === 1 ? "" : "s"}
            </p>
          ) : null}

          <div className="flex flex-col">
            <div
              aria-hidden="true"
              className="hidden grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,0.8fr)_auto] items-center gap-4 border-b border-border py-2 md:grid"
            >
              <span className="meta-label">Name</span>
              <span className="meta-label">Email</span>
              <span className="meta-label">Role</span>
              <span className="meta-label sr-only">Actions</span>
            </div>
            <div className="flex flex-col" role="list">
              {filteredMembers.map((member) => (
                <MemberRow
                  key={member.membershipId}
                  member={member}
                  onManageAccess={openAccessDialog}
                  onRemove={setRemoveMember}
                  ownerCount={optimisticMembers.filter((m) => m.role === "owner").length}
                  readOnly={readOnly}
                />
              ))}
            </div>
            {filteredMembers.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-center">
                <p className="text-sm font-medium text-foreground">
                  No team members match “{search.trim()}”.
                </p>
                <p className="text-sm text-muted-foreground">
                  Try a different name or email address.
                </p>
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() => setSearch("")}
                >
                  Clear search
                </Button>
              </div>
            ) : null}
          </div>

      {view.invites.length ? (
        <PendingInvitesDialog
          invites={view.invites}
          inviteOrigin={origin}
          isCancelPending={isCancelInvitePending}
          onCancelInvite={cancelInviteFormAction}
          onCopyInvite={copyText}
          open={pendingInvitesOpen}
          onOpenChange={setPendingInvitesOpen}
        />
      ) : null}

      <InviteMemberDialog
        email={email}
        isPending={isInvitePending}
        onEmailChange={setEmail}
        onOpenChange={setInviteOpen}
        onRoleChange={setRole}
        onSubmit={inviteFormAction}
        open={inviteOpen}
        role={role}
        inviteLinkUrl={inviteLinkUrl}
        emailAvailable={emailAvailable}
        isInviteLinkPending={isInviteLinkPending}
        onCreateInviteLink={linkFormAction}
        onRegenerateInviteLink={regenFormAction}
        readOnly={readOnly}
      />

      <ManageAccessDialog
        member={accessMember}
        onMemberChange={setAccessMember}
        onRoleChange={setAccessRole}
        onSubmit={updateRoleFormAction}
        role={accessRole}
        submitting={isRoleUpdatePending}
      />

      <RemoveMemberDialog
        member={removeMember}
        onMemberChange={setRemoveMember}
        onSubmit={removeMemberFormAction}
        submitting={isRemoveMemberPending}
      />
    </div>
  );
}

export function MembersStaticFallback() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="flex items-center gap-2">
        <Skeleton className="h-8 flex-1 rounded-md sm:h-8" />
        <Skeleton className="h-8 w-20 shrink-0 rounded-md sm:h-8" />
      </div>
      <div className="flex flex-col">
        <div className="hidden grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,0.8fr)_auto] items-center gap-4 border-b border-border py-2 md:grid">
          <span className="meta-label">Name</span>
          <span className="meta-label">Email</span>
          <span className="meta-label">Role</span>
        </div>
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            className="flex items-center gap-3 border-b border-border py-3"
            key={index}
          >
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Skeleton className="h-4 w-32 max-w-full rounded-md" />
              <Skeleton className="h-3.5 w-48 max-w-full rounded-md" />
            </div>
            <Skeleton className="hidden h-5 w-16 shrink-0 rounded-full md:block" />
          </div>
        ))}
      </div>
    </div>
  );
}

export { InviteMemberDialog } from "./business-members-manager-invite-dialog";
