"use client";

/** Manage-access dialog: change a member's role. */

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
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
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

import {
  assignableRoles,
  type AssignableRole,
} from "./business-members-manager-shared";
export function ManageAccessDialog({
  member,
  onMemberChange,
  onRoleChange,
  onSubmit,
  role,
  submitting,
}: {
  member: BusinessMemberView | null;
  onMemberChange: (member: BusinessMemberView | null) => void;
  onRoleChange: (role: AssignableRole) => void;
  onSubmit: ReturnType<typeof useActionStateWithSonner<BusinessMemberInviteActionState>>[1];
  role: AssignableRole;
  submitting: boolean;
}) {
  return (
    <Dialog
      open={Boolean(member)}
      onOpenChange={(open) => {
        if (!open) {
          onMemberChange(null);
        }
      }}
    >
      <DialogContent className="sm:max-w-xl">
        {member ? (
          <form
            action={async (formData) => {
              formData.set("membershipId", member.membershipId);
              formData.set("userId", member.userId);
              formData.set("role", role);
              await onSubmit(formData);
              onMemberChange(null);
            }}
          >
            <DialogHeader>
              <DialogTitle>Manage access</DialogTitle>
              <DialogDescription>
                Choose what {member.name} can do in this business.
              </DialogDescription>
            </DialogHeader>

            <DialogBody>
              <FieldSet>
                <FieldLegend>Role</FieldLegend>
                <RadioGroup
                  name="role"
                  value={role}
                  onValueChange={(value) => {
                    onRoleChange(value as AssignableRole);
                  }}
                >
                  {assignableRoles.map((roleValue) => {
                    const id = `member-role-${member.membershipId}-${roleValue}`;
                    const meta = businessMemberRoleMeta[roleValue];

                    return (
                      <Field
                        className="rounded-xl border border-border bg-muted/60 p-3"
                        key={roleValue}
                        orientation="horizontal"
                      >
                        <RadioGroupItem
                          disabled={submitting}
                          id={id}
                          value={roleValue}
                        />
                        <FieldContent>
                          <FieldLabel htmlFor={id}>{meta.label}</FieldLabel>
                          <FieldDescription>{meta.description}</FieldDescription>
                        </FieldContent>
                      </Field>
                    );
                  })}
                </RadioGroup>
              </FieldSet>
            </DialogBody>

            <DialogFooter>
              <DialogClose asChild>
                <Button disabled={submitting} type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button disabled={submitting} type="submit">
                Save changes
              </Button>
            </DialogFooter>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
