"use client";

/** Remove/leave confirmation dialog for a business member. */

import {
  UserMinus,
} from "lucide-react";

import {
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayClose,
  ResponsiveOverlayContent,
  ResponsiveOverlayFooter,
} from "@/components/ui/responsive-overlay";
import { ConfirmationHeader } from "@/components/shared/confirmation-dialog";
import { Button } from "@/components/ui/button";
import type {
  BusinessMemberInviteActionState,
} from "@/features/business-members/action-types";
import type {
  BusinessMemberView,
} from "@/features/business-members/types";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import {
  businessMemberRoleMeta,
} from "@/lib/business-members";

export function RemoveMemberDialog({
  member,
  onMemberChange,
  onSubmit,
  submitting,
}: {
  member: BusinessMemberView | null;
  onMemberChange: (member: BusinessMemberView | null) => void;
  onSubmit: ReturnType<typeof useActionStateWithSonner<BusinessMemberInviteActionState>>[1];
  submitting: boolean;
}) {
  const isSelf = member?.isCurrentUser ?? false;

  return (
    <ResponsiveOverlay
      open={Boolean(member)}
      onOpenChange={(open) => {
        if (!open) {
          onMemberChange(null);
        }
      }}
    >
      <ResponsiveOverlayContent className="sm:max-w-md">
        {member ? (
          <>
            <ConfirmationHeader
              tone="destructive"
              icon={UserMinus}
              title={isSelf ? "Leave this business?" : "Remove member?"}
              description={
                isSelf
                  ? "You will lose access to this business, including inquiries, quotes, follow-ups, and settings."
                  : `${member.name} will lose access to this business, including inquiries, quotes, follow-ups, and settings.`
              }
            />
            <form
              action={async (formData) => {
                formData.set("membershipId", member.membershipId);
                formData.set("userId", member.userId);
                await onSubmit(formData);
                onMemberChange(null);
              }}
            >
              <ResponsiveOverlayBody>
                <div className="rounded-xl border border-border bg-muted/20 p-4">
                  <p className="truncate text-sm font-medium text-foreground">
                    {member.email}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Current role: {businessMemberRoleMeta[member.role].label}
                  </p>
                </div>
              </ResponsiveOverlayBody>
              <ResponsiveOverlayFooter>
                <ResponsiveOverlayClose asChild>
                  <Button disabled={submitting} type="button" variant="outline">
                    Cancel
                  </Button>
                </ResponsiveOverlayClose>
                <Button disabled={submitting} type="submit" variant="destructive">
                  {isSelf ? "Leave" : "Remove"}
                </Button>
              </ResponsiveOverlayFooter>
            </form>
          </>
        ) : null}
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  );
}
