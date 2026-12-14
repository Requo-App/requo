"use client";

import type { Dispatch, SetStateAction } from "react";
import {
  CheckCircle2,
  LogOut,
  OctagonMinus,
  ShieldCheck,
  ShieldX,
  Trash2,
  UserCog,
  UserRoundCheck,
} from "lucide-react";

import { ToolbarButton } from "./admin-user-toolbar-button";
import type { InputModal, PendingConfirm } from "./admin-user-toolbar-types";

/** Lifecycle + role action buttons for the admin user toolbar. */
export function AdminUserToolbarActions({
  targetEmail,
  targetEmailVerified,
  targetIsSuspended,
  targetIsAdmin,
  canDemoteTarget,
  isSelf,
  isPending,
  askConfirm,
  setInputModal,
}: {
  targetEmail: string;
  targetEmailVerified: boolean;
  targetIsSuspended: boolean;
  targetIsAdmin: boolean;
  canDemoteTarget: boolean;
  isSelf: boolean;
  isPending: boolean;
  askConfirm: (next: PendingConfirm) => void;
  setInputModal: Dispatch<SetStateAction<InputModal>>;
}) {
  return (
      <div className="flex flex-wrap items-center gap-2">
        <ToolbarButton
          disabled={isPending || targetEmailVerified}
          disabledReason={
            targetEmailVerified ? "Email is already verified." : undefined
          }
          icon={CheckCircle2}
          isPending={isPending}
          label="Verify email"
          onClick={() =>
            askConfirm({
              kind: "verify",
              label: "Verify email",
              description: `Mark ${targetEmail} as verified.`,
              confirmLabel: "Verify email",
            })
          }
          selfBlocked={isSelf}
          variant="outline"
        />

        <ToolbarButton
          disabled={isPending}
          icon={LogOut}
          isPending={isPending}
          label="Revoke sessions"
          onClick={() =>
            askConfirm({
              kind: "revoke",
              label: "Revoke all sessions",
              description: `Sign ${targetEmail} out of every active session.`,
              confirmLabel: "Revoke sessions",
            })
          }
          selfBlocked={isSelf}
          variant="outline"
        />

        {targetIsSuspended ? (
          <ToolbarButton
            disabled={isPending}
            icon={UserRoundCheck}
            isPending={isPending}
            label="Reinstate"
            onClick={() =>
              askConfirm({
                kind: "unsuspend",
                label: "Reinstate user",
                description: `Restore sign-in for ${targetEmail}.`,
                confirmLabel: "Reinstate",
              })
            }
            selfBlocked={false}
            variant="outline"
          />
        ) : (
          <ToolbarButton
            disabled={isPending}
            icon={OctagonMinus}
            isPending={isPending}
            label="Suspend"
            onClick={() => setInputModal("suspend")}
            selfBlocked={isSelf}
            variant="outline"
          />
        )}

        {targetIsAdmin ? (
          <ToolbarButton
            disabled={isPending || !canDemoteTarget}
            disabledReason={
              canDemoteTarget ? undefined : "This is the last remaining admin."
            }
            icon={ShieldX}
            isPending={isPending}
            label="Remove admin"
            onClick={() =>
              askConfirm({
                kind: "demote",
                label: "Remove admin access",
                description: `Revoke admin console access for ${targetEmail}. They keep their normal Requo account.`,
                confirmLabel: "Remove admin",
              })
            }
            selfBlocked={isSelf}
            variant="outline"
          />
        ) : (
          <ToolbarButton
            disabled={isPending}
            icon={ShieldCheck}
            isPending={isPending}
            label="Promote to admin"
            onClick={() =>
              askConfirm({
                kind: "promote",
                label: "Promote to admin",
                description: `Grant ${targetEmail} access to the admin console.`,
                confirmLabel: "Promote to admin",
              })
            }
            selfBlocked={false}
            variant="outline"
          />
        )}

        <ToolbarButton
          disabled={isPending}
          icon={UserCog}
          isPending={isPending}
          label="Impersonate"
          onClick={() =>
            askConfirm({
              kind: "impersonate",
              label: "Start impersonation",
              description: `Sign in as ${targetEmail}. The impersonation banner stays visible until you stop.`,
              confirmLabel: "Start impersonation",
            })
          }
          selfBlocked={isSelf}
          variant="outline"
        />

        <ToolbarButton
          disabled={isPending}
          icon={Trash2}
          isPending={isPending}
          label="Delete"
          onClick={() =>
            askConfirm({
              kind: "delete",
              label: "Delete user",
              description: `Permanently delete ${targetEmail}. Data cascades per the existing schema.`,
              confirmLabel: "Delete user",
            })
          }
          selfBlocked={isSelf}
          variant="destructive"
        />
      </div>
  );
}
