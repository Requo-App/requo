"use client";

/** Invite-member dialog: email or link invites with role selection. */

import { useState } from "react";
import {
  Copy,
  RotateCw,
  Send,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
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
import { Input } from "@/components/ui/input";
import type {
  BusinessMemberInviteActionState,
} from "@/features/business-members/action-types";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import {
  businessMemberRoleMeta,
} from "@/lib/business-members";

import {
  roleOptions,
  type InviteAssignableRole,
} from "./business-members-manager-shared";
export function InviteMemberDialog({
  email,
  isPending,
  onEmailChange,
  onOpenChange,
  onRoleChange,
  onSubmit,
  open,
  role,
  inviteLinkUrl,
  emailAvailable = true,
  isInviteLinkPending = false,
  onCreateInviteLink,
  onRegenerateInviteLink,
  onCopyInviteLink,
  readOnly = false,
}: {
  email: string;
  isPending: boolean;
  onEmailChange: (value: string) => void;
  onOpenChange: (open: boolean) => void;
  onRoleChange: (role: InviteAssignableRole) => void;
  onSubmit: ReturnType<typeof useActionStateWithSonner<BusinessMemberInviteActionState>>[1];
  open: boolean;
  role: InviteAssignableRole;
  inviteLinkUrl?: string | null;
  emailAvailable?: boolean;
  isInviteLinkPending?: boolean;
  onCreateInviteLink?: ReturnType<typeof useActionStateWithSonner<BusinessMemberInviteActionState>>[1];
  onRegenerateInviteLink?: ReturnType<typeof useActionStateWithSonner<BusinessMemberInviteActionState>>[1];
  onCopyInviteLink?: (value: string) => Promise<void>;
  readOnly?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const showLinkSection =
    inviteLinkUrl !== undefined ||
    onCreateInviteLink !== undefined ||
    onRegenerateInviteLink !== undefined;

  async function handleCopyLink() {
    if (!inviteLinkUrl) {
      return;
    }

    if (onCopyInviteLink) {
      await onCopyInviteLink(inviteLinkUrl);
    } else {
      await navigator.clipboard.writeText(inviteLinkUrl);
    }

    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Invite members</DialogTitle>
          <DialogDescription>
            {emailAvailable
              ? "Share an invite link or send an invite email to teammates who help manage inquiries, quotes, and follow-ups for this business."
              : "Share an invite link to bring teammates into this business. They can create an account from the link."}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="flex flex-col gap-6">
            {showLinkSection ? (
              <section aria-labelledby="member-invite-link-heading" className="flex flex-col gap-2">
                <h3
                  id="member-invite-link-heading"
                  className="text-sm font-semibold text-foreground"
                >
                  Invite by link
                </h3>
                <p className="text-sm leading-6 text-muted-foreground">
                  {emailAvailable
                    ? "Share this link to invite users to join this business."
                    : "Copy this link and send it to your teammate. They can create an account from the link and join this business."}
                </p>
                {inviteLinkUrl ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      aria-label="Business invite link"
                      className="min-w-0 flex-1 font-mono text-xs"
                      readOnly
                      value={inviteLinkUrl}
                      onFocus={(event) => event.currentTarget.select()}
                    />
                    <Button
                      className="shrink-0"
                      disabled={isInviteLinkPending}
                      onClick={handleCopyLink}
                      type="button"
                    >
                      <Copy data-icon="inline-start" />
                      {copied ? "Copied" : "Copy link"}
                    </Button>
                  </div>
                ) : (
                  <div>
                    <Button
                      disabled={readOnly || isInviteLinkPending || !onCreateInviteLink}
                      onClick={async () => onCreateInviteLink?.(new FormData())}
                      type="button"
                      variant="outline"
                    >
                      {isInviteLinkPending ? "Creating link..." : "Create invite link"}
                    </Button>
                  </div>
                )}
                {inviteLinkUrl && !readOnly && onRegenerateInviteLink ? (
                  <div>
                    <Button
                      className="px-0"
                      disabled={isInviteLinkPending}
                      onClick={async () => onRegenerateInviteLink(new FormData())}
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      <RotateCw data-icon="inline-start" />
                      Regenerate link
                    </Button>
                  </div>
                ) : null}
              </section>
            ) : null}

            {showLinkSection ? <div aria-hidden="true" className="border-t border-border" /> : null}

            {emailAvailable ? (
              <section aria-labelledby="member-invite-email-heading" className="flex flex-col gap-2">
                <h3
                  id="member-invite-email-heading"
                  className="text-sm font-semibold text-foreground"
                >
                  Invite by email
                </h3>
                <p className="text-sm leading-6 text-muted-foreground">
                  Send an invite email to your team.
                </p>
                <form
                  action={async (formData) => {
                    formData.set("email", email);
                    formData.set("role", role);
                    await onSubmit(formData);
                    onEmailChange("");
                  }}
                >
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      autoComplete="email"
                      aria-label="Email address"
                      className="min-w-0 flex-1"
                      disabled={isPending || readOnly}
                      id="member-invite-email"
                      name="email"
                      onChange={(event) => onEmailChange(event.target.value)}
                      placeholder="tim@apple.com"
                      type="email"
                      value={email}
                    />
                    <Combobox
                      buttonClassName="sm:w-40"
                      disabled={isPending || readOnly}
                      id="member-invite-role"
                      onValueChange={(value) => {
                        onRoleChange(value as InviteAssignableRole);
                      }}
                      options={roleOptions}
                      placeholder="Default role"
                      renderOption={(option) => {
                        const optionRole = option.value as InviteAssignableRole;

                        return (
                          <div className="flex flex-col gap-1">
                            <span className="truncate">
                              {businessMemberRoleMeta[optionRole].label}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {businessMemberRoleMeta[optionRole].description}
                            </span>
                          </div>
                        );
                      }}
                      searchable={false}
                      value={role}
                    />
                    <Button
                      className="shrink-0"
                      disabled={isPending || readOnly || email.trim().length === 0}
                      type="submit"
                    >
                      <Send data-icon="inline-start" />
                      Invite
                    </Button>
                  </div>
                </form>
              </section>
            ) : (
              <section aria-labelledby="member-invite-email-heading" className="flex flex-col gap-2">
                <h3
                  id="member-invite-email-heading"
                  className="text-sm font-semibold text-foreground"
                >
                  Invite by email
                </h3>
                <p className="text-sm leading-6 text-muted-foreground">
                  Email isn&apos;t configured on this installation, so invite
                  emails are unavailable. Share the invite link above instead —
                  your teammate can create an account from that link.
                </p>
              </section>
            )}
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
