"use client";

import { useCallback, useState, useTransition } from "react";
import { toast } from "@/components/shared/notify";

import { ConfirmPasswordDialog } from "@/features/admin/components/confirm-password-dialog";
import {
  archiveBusinessAction,
  deleteBusinessAction,
  restoreBusinessAction,
} from "@/features/admin/mutations-businesses";
import { cancelBusinessSubscriptionAction } from "@/features/admin/mutations-billing-cancel";
import { overridePlanTierAction } from "@/features/admin/mutations-billing-override";
import type { AdminActionResult } from "@/features/admin/types";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";
import { type PlanTier } from "@/lib/plans/plans";

export type { AdminBusinessToolbarStatus } from "./admin-business-toolbar-types";

import { AdminBusinessToolbarActions } from "./admin-business-toolbar-actions";
import { AdminBusinessInputDialogs } from "./admin-business-toolbar-dialogs";
import {
  OVERRIDABLE_PLANS,
  type AdminBusinessToolbarProps,
  type InputModal,
  type PendingConfirm,
} from "./admin-business-toolbar-types";

/**
 * Action toolbar for `/admin/businesses/[businessId]`, rendered in the
 * header. Every action runs behind a modal: plan/cancel collect input
 * first, then all five flow through the password re-confirmation
 * dialog before calling their server action.
 *
 * Lifecycle is soft state only (archive / restore / soft-delete) —
 * there is no admin hard-delete. Subscription writes go through the
 * business-scoped subscription service, the same path as checkout.
 */
export function AdminBusinessToolbar({
  businessId,
  businessName,
  isSelfHosted,
  status,
  subscription,
}: AdminBusinessToolbarProps) {
  const { scheduleRefresh } = useDeferredRefresh();
  const [isPending, startTransition] = useTransition();
  const [inputModal, setInputModal] = useState<InputModal>(null);
  const [pendingConfirm, setPendingConfirm] =
    useState<PendingConfirm | null>(null);

  const [plan, setPlan] = useState<Exclude<PlanTier, "free">>(
    subscription && OVERRIDABLE_PLANS.includes(subscription.plan as Exclude<PlanTier, "free">)
      ? (subscription.plan as Exclude<PlanTier, "free">)
      : "pro",
  );
  const [planReason, setPlanReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  const canCancel =
    subscription !== null &&
    subscription.status !== "canceled" &&
    subscription.status !== "expired";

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

      startTransition(async () => {
        switch (queued.kind) {
          case "plan": {
            const result = await overridePlanTierAction({
              businessId,
              plan: queued.plan ?? "pro",
              reason: queued.reason || undefined,
              confirmToken: token,
            });
            handleResult(result, `Updated ${businessName}.`);
            return;
          }
          case "cancel": {
            const result = await cancelBusinessSubscriptionAction({
              businessId,
              reason: queued.reason || undefined,
              confirmToken: token,
            });
            handleResult(result, `Canceled ${businessName}'s subscription.`);
            return;
          }
          case "archive": {
            const result = await archiveBusinessAction({
              businessId,
              confirmToken: token,
            });
            handleResult(result, `Archived ${businessName}.`);
            return;
          }
          case "restore": {
            const result = await restoreBusinessAction({
              businessId,
              confirmToken: token,
            });
            handleResult(result, `Restored ${businessName}.`);
            return;
          }
          case "delete": {
            const result = await deleteBusinessAction({
              businessId,
              confirmToken: token,
            });
            handleResult(result, `Deleted ${businessName}.`);
            return;
          }
        }
      });
    },
    [businessId, businessName, handleResult, pendingConfirm],
  );

  const askConfirm = useCallback((next: PendingConfirm) => {
    setInputModal(null);
    setPendingConfirm(next);
  }, []);

  return (
    <>
      <AdminBusinessToolbarActions
        askConfirm={askConfirm}
        businessName={businessName}
        canCancel={canCancel}
        isPending={isPending}
        isSelfHosted={isSelfHosted}
        onOpenCancel={() => setInputModal("cancel")}
        onOpenPlan={() => setInputModal("plan")}
        status={status}
      />

      <AdminBusinessInputDialogs
        askConfirm={askConfirm}
        businessName={businessName}
        cancelReason={cancelReason}
        inputModal={inputModal}
        onCancelReasonChange={setCancelReason}
        onClose={() => setInputModal(null)}
        onPlanChange={setPlan}
        onPlanReasonChange={setPlanReason}
        plan={plan}
        planReason={planReason}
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
    </>
  );
}
