"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import { toast } from "@/components/shared/notify";

import { TooltipProvider } from "@/components/ui/tooltip";
import { ConfirmPasswordDialog } from "@/features/admin/components/confirm-password-dialog";
import { forceVerifyEmailAction } from "@/features/admin/mutations-emails";
import { revokeAllSessionsAction } from "@/features/admin/mutations-users-sessions";
import {
  suspendUserAction,
  unsuspendUserAction,
} from "@/features/admin/mutations-users-suspension";
import {
  deleteUserAction,
  demoteFromAdminAction,
  promoteToAdminAction,
} from "@/features/admin/mutations-users-roles";
import {
  ADMIN_USERS_PATH,
  getAdminStartImpersonationPath,
} from "@/features/admin/navigation";
import type { AdminActionResult } from "@/features/admin/types";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import { useProgressRouter } from "@/hooks/use-progress-router";

import { AdminUserToolbarActions } from "./admin-user-toolbar-actions";
import { AdminSuspendDialog } from "./admin-user-toolbar-suspend-dialog";
import type {
  AdminUserToolbarProps,
  InputModal,
  PendingConfirm,
} from "./admin-user-toolbar-types";

/**
 * Action toolbar for `/admin/users/[userId]`, rendered in the header.
 *
 * Account lifecycle (verify, revoke, suspend, promote, impersonate,
 * delete) plus the subscription overrides (plan change, force cancel).
 * Suspend / plan / cancel collect input in a modal first; everything
 * flows through the password re-confirmation dialog before calling
 * its server action — the same shape as the business toolbar.
 *
 * Self-target buttons render disabled with an explanatory tooltip
 * instead of being hidden, so the surface stays discoverable.
 */
export function AdminUserToolbar({
  targetUserId,
  targetEmail,
  targetIsSuspended,
  targetEmailVerified,
  targetIsAdmin,
  canDemoteTarget,
  adminUserId,
}: AdminUserToolbarProps) {
  const router = useProgressRouter();
  const { scheduleRefresh } = useDeferredRefresh();
  const [isPending, startTransition] = useTransition();
  const [inputModal, setInputModal] = useState<InputModal>(null);
  const [pendingConfirm, setPendingConfirm] =
    useState<PendingConfirm | null>(null);
  const impersonateFormRef = useRef<HTMLFormElement | null>(null);
  const impersonateTokenInputRef = useRef<HTMLInputElement | null>(null);

  const [suspendReason, setSuspendReason] = useState("");

  const isSelf = targetUserId === adminUserId;

  const handleResult = useCallback(
    (result: AdminActionResult, fallbackSuccess: string) => {
      if (result.ok) {
        toast.success(result.message ?? fallbackSuccess);
        scheduleRefresh();
      } else {
        toast.error(result.error);
      }
    },
    [scheduleRefresh],
  );

  const runConfirmed = useCallback(
    (token: string) => {
      const queued = pendingConfirm;
      if (!queued) {
        return;
      }

      setPendingConfirm(null);

      if (queued.kind === "impersonate") {
        // Route impersonation through the existing POST handler so
        // the session swap + redirect happens server-side.
        if (impersonateTokenInputRef.current && impersonateFormRef.current) {
          impersonateTokenInputRef.current.value = token;
          impersonateFormRef.current.requestSubmit();
        }
        return;
      }

      startTransition(async () => {
        switch (queued.kind) {
          case "verify": {
            const result = await forceVerifyEmailAction({
              targetUserId,
              confirmToken: token,
            });
            handleResult(result, `Email verified for ${targetEmail}.`);
            return;
          }
          case "revoke": {
            const result = await revokeAllSessionsAction({
              targetUserId,
              confirmToken: token,
            });
            handleResult(result, `Sessions revoked for ${targetEmail}.`);
            return;
          }
          case "suspend": {
            const result = await suspendUserAction({
              targetUserId,
              reason: queued.reason || undefined,
              confirmToken: token,
            });
            handleResult(result, `Suspended ${targetEmail}.`);
            return;
          }
          case "unsuspend": {
            const result = await unsuspendUserAction({
              targetUserId,
              confirmToken: token,
            });
            handleResult(result, `Reinstated ${targetEmail}.`);
            return;
          }
          case "promote": {
            const result = await promoteToAdminAction({
              targetUserId,
              confirmToken: token,
            });
            handleResult(result, `Promoted ${targetEmail} to admin.`);
            return;
          }
          case "demote": {
            const result = await demoteFromAdminAction({
              targetUserId,
              confirmToken: token,
            });
            handleResult(result, `Removed admin access from ${targetEmail}.`);
            return;
          }
          case "delete": {
            const result = await deleteUserAction({
              targetUserId,
              confirmToken: token,
            });
            handleResult(result, `Deleted ${targetEmail}.`);
            if (result.ok) {
              router.replace(ADMIN_USERS_PATH);
            }
            return;
          }
        }
      });
    },
    [handleResult, pendingConfirm, router, targetEmail, targetUserId],
  );

  const askConfirm = useCallback((next: PendingConfirm) => {
    setInputModal(null);
    setPendingConfirm(next);
  }, []);

  return (
    <TooltipProvider delayDuration={150}>
      <AdminUserToolbarActions
        askConfirm={askConfirm}
        canDemoteTarget={canDemoteTarget}
        isPending={isPending}
        isSelf={isSelf}
        setInputModal={setInputModal}
        targetEmail={targetEmail}
        targetEmailVerified={targetEmailVerified}
        targetIsAdmin={targetIsAdmin}
        targetIsSuspended={targetIsSuspended}
      />

      {/* Hidden form used by the impersonation action so the redirect
          happens server-side. The dialog populates the token input
          before submitting. */}
      <form
        action={getAdminStartImpersonationPath(targetUserId)}
        className="hidden"
        method="POST"
        ref={impersonateFormRef}
      >
        <input
          name="confirmToken"
          ref={impersonateTokenInputRef}
          type="hidden"
        />
      </form>

      <AdminSuspendDialog
        askConfirm={askConfirm}
        onClose={() => setInputModal(null)}
        open={inputModal !== null}
        setSuspendReason={setSuspendReason}
        suspendReason={suspendReason}
        targetEmail={targetEmail}
      />

      <ConfirmPasswordDialog
        actionLabel={pendingConfirm?.label ?? ""}
        confirmLabel={pendingConfirm?.confirmLabel}
        description={pendingConfirm?.description}
        onConfirmed={runConfirmed}
        onOpenChange={(open) => {
          if (!open) {
            setPendingConfirm(null);
          }
        }}
        open={pendingConfirm !== null}
      />
    </TooltipProvider>
  );
}
