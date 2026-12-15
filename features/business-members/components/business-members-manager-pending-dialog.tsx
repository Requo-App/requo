"use client";

/** Pending invites dialog: copy links or cancel outstanding invites. */

import {
  Copy,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  BusinessMemberInviteActionState,
} from "@/features/business-members/action-types";
import type {
  BusinessMemberInviteView,
} from "@/features/business-members/types";
import { getBusinessMemberInvitePath } from "@/features/businesses/routes";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import {
  businessMemberRoleMeta,
} from "@/lib/business-members";

export function PendingInvitesDialog({
  invites,
  inviteOrigin,
  isCancelPending,
  onCancelInvite,
  onCopyInvite,
  open,
  onOpenChange,
}: {
  invites: BusinessMemberInviteView[];
  inviteOrigin: string;
  isCancelPending: boolean;
  onCancelInvite: ReturnType<typeof useActionStateWithSonner<BusinessMemberInviteActionState>>[1];
  onCopyInvite: (value: string) => Promise<void>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Pending invites</DialogTitle>
          <DialogDescription>
            Copy an invite link or cancel access before the invite is accepted.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="grid gap-3">
            {invites.map((invite) => {
              const inviteUrl = `${inviteOrigin}${getBusinessMemberInvitePath(invite.token)}`;
              const roleLabel = businessMemberRoleMeta[invite.role].label;

              return (
                <div
                  className="rounded-xl border border-border bg-muted/20 p-4"
                  key={invite.inviteId}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {invite.email}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {roleLabel} invite, expires{" "}
                        {new Date(invite.expiresAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 sm:justify-end">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={async () => onCopyInvite(inviteUrl)}
                      >
                        <Copy data-icon="inline-start" />
                        Copy link
                      </Button>

                      <form action={onCancelInvite}>
                        <input
                          type="hidden"
                          name="inviteId"
                          value={invite.inviteId}
                        />
                        <Button
                          disabled={isCancelPending}
                          size="sm"
                          type="submit"
                          variant="outline"
                        >
                          <Trash2 data-icon="inline-start" />
                          Cancel
                        </Button>
                      </form>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </DialogBody>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Done
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
