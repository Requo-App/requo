"use client";

import { Archive, CreditCard, OctagonMinus, RotateCcw, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

import type { AdminBusinessToolbarStatus, PendingConfirm } from "./admin-business-toolbar-types";

/** Business toolbar action row: plan/cancel (cloud), archive/restore, delete. */
export function AdminBusinessToolbarActions({
  isSelfHosted,
  isPending,
  canCancel,
  status,
  businessName,
  askConfirm,
  onOpenPlan,
  onOpenCancel,
}: {
  isSelfHosted: boolean;
  isPending: boolean;
  canCancel: boolean;
  status: AdminBusinessToolbarStatus;
  businessName: string;
  askConfirm: (next: PendingConfirm) => void;
  onOpenPlan: () => void;
  onOpenCancel: () => void;
}) {
  return (
      <div className="flex flex-wrap items-center gap-2">
        {!isSelfHosted ? (
          <>
            <Button
              disabled={isPending}
              onClick={onOpenPlan}
              type="button"
              variant="outline"
            >
              <CreditCard data-icon="inline-start" aria-hidden="true" />
              Change plan
            </Button>

            <Button
              disabled={isPending || !canCancel}
              onClick={onOpenCancel}
              title={
                canCancel
                  ? undefined
                  : "No active subscription to cancel on this business."
              }
              type="button"
              variant="outline"
            >
              <OctagonMinus data-icon="inline-start" aria-hidden="true" />
              Cancel subscription
            </Button>
          </>
        ) : null}

        {status === "active" ? (
          <Button
            disabled={isPending}
            onClick={() =>
              askConfirm({
                kind: "archive",
                label: "Archive",
                description: `${businessName} becomes read-only and hides from active views. Reversible.`,
                confirmLabel: "Archive",
              })
            }
            type="button"
            variant="outline"
          >
            {isPending ? (
              <Spinner data-icon="inline-start" aria-hidden="true" />
            ) : (
              <Archive data-icon="inline-start" aria-hidden="true" />
            )}
            Archive
          </Button>
        ) : (
          <Button
            disabled={isPending}
            onClick={() =>
              askConfirm({
                kind: "restore",
                label: "Restore",
                description: `${businessName} becomes active again.`,
                confirmLabel: "Restore",
              })
            }
            type="button"
            variant="outline"
          >
            {isPending ? (
              <Spinner data-icon="inline-start" aria-hidden="true" />
            ) : (
              <RotateCcw data-icon="inline-start" aria-hidden="true" />
            )}
            Restore
          </Button>
        )}

        {status !== "deleted" ? (
          <Button
            disabled={isPending}
            onClick={() =>
              askConfirm({
                kind: "delete",
                label: "Delete",
                description: `${businessName} is soft-deleted and drops out of lists. Restorable from this page — no data is removed.`,
                confirmLabel: "Delete",
              })
            }
            type="button"
            variant="destructive"
          >
            {isPending ? (
              <Spinner data-icon="inline-start" aria-hidden="true" />
            ) : (
              <Trash2 data-icon="inline-start" aria-hidden="true" />
            )}
            Delete
          </Button>
        ) : null}
      </div>
  );
}
