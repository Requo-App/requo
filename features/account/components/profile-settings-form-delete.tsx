"use client";

/** Danger zone: confirmed account deletion. */

import {
  useState,
} from "react";
import {
  ShieldAlert,
  Trash2,
} from "lucide-react";

import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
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
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type {
  AccountDeleteActionState,
  AccountSecurityView,
} from "@/features/account/types";

import { AccountSection } from "./profile-settings-form-section";
/* -------------------------------------------------------------------------- */
/*  Danger zone                                                                */
/* -------------------------------------------------------------------------- */

const initialDeleteState: AccountDeleteActionState = {};

export function DeleteAccountSection({
  deleteAccountAction,
  security,
}: {
  deleteAccountAction: (
    state: AccountDeleteActionState,
    formData: FormData,
  ) => Promise<AccountDeleteActionState>;
  security: AccountSecurityView;
}) {
  const [deleteState, deleteFormAction, isDeletePending] = useActionStateWithSonner(
    deleteAccountAction,
    initialDeleteState,
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const accountDeletionBlocked = !security.deletion.allowed;

  return (
    <AccountSection
      title="Danger zone"
      description="Delete account and all the associated data"
    >
      <div className="flex justify-start">
        <Button
          className="border-destructive/40 text-destructive-ink hover:bg-destructive/10 hover:text-destructive-ink"
          onClick={() => setConfirmOpen(true)}
          type="button"
          variant="outline"
        >
          Delete account
        </Button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete account</DialogTitle>
            <DialogDescription>
              {accountDeletionBlocked
                ? "Resolve business ownership or billing blockers before deleting this account."
                : "This action is permanent. Your profile, sessions, and account access will be permanently deleted."}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="flex flex-col gap-4">
            {accountDeletionBlocked ? (
              <div className="grid gap-2">
                {security.deletion.blockers.map((blocker, index) => (
                  <div
                    className="rounded-xl border border-border/70 px-4 py-3 text-sm"
                    key={`${blocker.code}-${index}`}
                  >
                    <p className="font-medium text-foreground">
                      <ShieldAlert
                        aria-hidden="true"
                        className="mr-1.5 inline size-4 text-destructive-ink"
                      />
                      {blocker.businessName ?? "Blocking relationship"}
                    </p>
                    <p className="mt-1 text-muted-foreground">{blocker.message}</p>
                  </div>
                ))}
              </div>
            ) : (
              <form action={deleteFormAction} className="flex flex-col gap-3">
                <FieldGroup>
                  <Field
                    data-invalid={
                      Boolean(deleteState.fieldErrors?.confirmation) || undefined
                    }
                  >
                    <FieldLabel htmlFor="security-delete-confirmation">
                      Type &quot;delete my account&quot; to confirm
                    </FieldLabel>
                    <FieldContent>
                      <Input
                        autoComplete="off"
                        disabled={isDeletePending}
                        id="security-delete-confirmation"
                        name="confirmation"
                        placeholder="delete my account"
                        required
                      />
                      <FieldError
                        errors={
                          deleteState.fieldErrors?.confirmation?.[0]
                            ? [
                                {
                                  message:
                                    deleteState.fieldErrors.confirmation[0],
                                },
                              ]
                            : undefined
                        }
                      />
                    </FieldContent>
                  </Field>
                </FieldGroup>

                {deleteState.error ? (
                  <p className="text-sm text-destructive-ink">{deleteState.error}</p>
                ) : null}

                <div className="flex justify-end gap-2">
                  <Button
                    onClick={() => setConfirmOpen(false)}
                    type="button"
                    variant="outline"
                  >
                    Cancel
                  </Button>
                  <Button
                    disabled={isDeletePending}
                    type="submit"
                    variant="destructive"
                  >
                    {isDeletePending ? (
                      <>
                        <Spinner data-icon="inline-start" aria-hidden="true" />
                        Deleting account...
                      </>
                    ) : (
                      <>
                        <Trash2 data-icon="inline-start" />
                        Delete account
                      </>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </DialogBody>

          {accountDeletionBlocked ? (
            <DialogFooter>
              <Button
                onClick={() => setConfirmOpen(false)}
                type="button"
                variant="outline"
              >
                Close
              </Button>
            </DialogFooter>
          ) : null}
        </DialogContent>
      </Dialog>
    </AccountSection>
  );
}
