"use client";

import type { Dispatch, SetStateAction } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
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
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

import type { PendingConfirm } from "./admin-user-toolbar-types";

/** Optional-reason input modal shown before a suspend confirmation. */
export function AdminSuspendDialog({
  targetEmail,
  suspendReason,
  setSuspendReason,
  open,
  onClose,
  askConfirm,
}: {
  targetEmail: string;
  suspendReason: string;
  setSuspendReason: Dispatch<SetStateAction<string>>;
  open: boolean;
  onClose: () => void;
  askConfirm: (next: PendingConfirm) => void;
}) {
  return (
      <Dialog
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
        }}
        open={open}
      >
        <DialogContent className="sm:max-w-md">
          {open ? (
            <>
              <DialogHeader>
                <DialogTitle>Suspend user</DialogTitle>
                <DialogDescription>
                  Block {targetEmail} from signing in and drop their live
                  sessions.
                </DialogDescription>
              </DialogHeader>
              <DialogBody>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="admin-suspend-reason">
                      Reason{" "}
                      <span className="font-normal text-muted-foreground">
                        (optional)
                      </span>
                    </FieldLabel>
                    <FieldContent>
                      <Textarea
                        id="admin-suspend-reason"
                        maxLength={500}
                        onChange={(event) =>
                          setSuspendReason(event.target.value)
                        }
                        placeholder="Why is support suspending this account?"
                        rows={2}
                        value={suspendReason}
                      />
                      <FieldDescription>
                        Shown to the user and recorded on the audit row.
                      </FieldDescription>
                    </FieldContent>
                  </Field>
                </FieldGroup>
              </DialogBody>
              <DialogFooter>
                <Button
                  onClick={() => onClose()}
                  type="button"
                  variant="ghost"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() =>
                    askConfirm({
                      kind: "suspend",
                      label: "Suspend user",
                      description: `Block ${targetEmail} from signing in.`,
                      confirmLabel: "Suspend",
                      reason: suspendReason.trim() || undefined,
                    })
                  }
                  type="button"
                  variant="destructive"
                >
                  Continue
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
  );
}
