"use client";

/** Password section: set/change password forms with visibility toggle state. */

import {
  useState,
} from "react";
import {
  KeyRound,
} from "lucide-react";

import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { PasswordInput } from "@/features/auth/components/password-input";
import type {
  AccountPasswordActionState,
} from "@/features/account/types";

import { AccountSection } from "./profile-settings-form-section";
/* -------------------------------------------------------------------------- */
/*  Password                                                                   */
/* -------------------------------------------------------------------------- */

const initialPasswordState: AccountPasswordActionState = {};

export function PasswordSection({
  changePasswordAction,
  hasPassword: initialHasPassword,
  setPasswordAction,
}: {
  changePasswordAction: (
    state: AccountPasswordActionState,
    formData: FormData,
  ) => Promise<AccountPasswordActionState>;
  hasPassword: boolean;
  setPasswordAction: (
    state: AccountPasswordActionState,
    formData: FormData,
  ) => Promise<AccountPasswordActionState>;
}) {
  const [revokeAfterPasswordChange, setRevokeAfterPasswordChange] = useState(true);
  const [setPasswordState, setPasswordFormAction, isSetPasswordPending] =
    useActionStateWithSonner(setPasswordAction, initialPasswordState);
  const [changePasswordState, changePasswordFormAction, isChangePasswordPending] =
    useActionStateWithSonner(changePasswordAction, initialPasswordState);
  const hasPassword = initialHasPassword || Boolean(setPasswordState.success);

  return (
    <AccountSection
      title={hasPassword ? "Change Password" : "Set Password"}
      description={
        hasPassword
          ? "Update the password used for email sign-in."
          : "Add password sign-in to this account."
      }
    >
      {hasPassword ? (
        <form action={changePasswordFormAction} className="flex flex-col gap-3">
          <FieldGroup>
            <Field
              data-invalid={
                Boolean(changePasswordState.fieldErrors?.currentPassword) ||
                undefined
              }
            >
              <FieldLabel htmlFor="security-current-password">
                Current password
              </FieldLabel>
              <FieldContent>
                <PasswordInput
                  autoComplete="current-password"
                  disabled={isChangePasswordPending}
                  id="security-current-password"
                  name="currentPassword"
                  placeholder="Enter your current password"
                  required
                />
                <FieldError
                  errors={
                    changePasswordState.fieldErrors?.currentPassword?.[0]
                      ? [
                          {
                            message:
                              changePasswordState.fieldErrors.currentPassword[0],
                          },
                        ]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>

            <Field
              data-invalid={
                Boolean(changePasswordState.fieldErrors?.newPassword) ||
                undefined
              }
            >
              <FieldLabel htmlFor="security-new-password">
                New password
              </FieldLabel>
              <FieldContent>
                <PasswordInput
                  autoComplete="new-password"
                  disabled={isChangePasswordPending}
                  id="security-new-password"
                  name="newPassword"
                  placeholder="At least 8 characters"
                  required
                />
                <FieldError
                  errors={
                    changePasswordState.fieldErrors?.newPassword?.[0]
                      ? [
                          {
                            message:
                              changePasswordState.fieldErrors.newPassword[0],
                          },
                        ]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>

            <Field
              data-invalid={
                Boolean(changePasswordState.fieldErrors?.confirmPassword) ||
                undefined
              }
            >
              <FieldLabel htmlFor="security-confirm-password">
                Confirm password
              </FieldLabel>
              <FieldContent>
                <PasswordInput
                  autoComplete="new-password"
                  disabled={isChangePasswordPending}
                  id="security-confirm-password"
                  name="confirmPassword"
                  placeholder="Re-enter your new password"
                  required
                />
                <FieldError
                  errors={
                    changePasswordState.fieldErrors?.confirmPassword?.[0]
                      ? [
                          {
                            message:
                              changePasswordState.fieldErrors
                                .confirmPassword[0],
                          },
                        ]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>

            <Field>
              <FieldContent>
                <input
                  name="revokeOtherSessions"
                  type="hidden"
                  value={String(revokeAfterPasswordChange)}
                />
                <label className="flex items-center justify-between gap-4 rounded-xl border border-border/70 px-4 py-3">
                  <span className="min-w-0 text-sm text-foreground">
                    Sign out other sessions
                    <span className="block text-xs text-muted-foreground">
                      End sessions on other devices after the password change.
                    </span>
                  </span>
                  <Switch
                    checked={revokeAfterPasswordChange}
                    disabled={isChangePasswordPending}
                    onCheckedChange={setRevokeAfterPasswordChange}
                  />
                </label>
              </FieldContent>
            </Field>
          </FieldGroup>

          <div className="flex justify-start">
            <Button disabled={isChangePasswordPending} type="submit">
              {isChangePasswordPending ? (
                <>
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                  Updating password...
                </>
              ) : (
                <>
                  <KeyRound data-icon="inline-start" />
                  Update password
                </>
              )}
            </Button>
          </div>
        </form>
      ) : (
        <form action={setPasswordFormAction} className="flex flex-col gap-3">
          <FieldGroup>
            <Field
              data-invalid={
                Boolean(setPasswordState.fieldErrors?.newPassword) || undefined
              }
            >
              <FieldLabel htmlFor="security-set-password">
                New password
              </FieldLabel>
              <FieldContent>
                <PasswordInput
                  autoComplete="new-password"
                  disabled={isSetPasswordPending}
                  id="security-set-password"
                  name="newPassword"
                  placeholder="At least 8 characters"
                  required
                />
                <FieldDescription>
                  This enables email + password sign-in in addition to any connected provider.
                </FieldDescription>
                <FieldError
                  errors={
                    setPasswordState.fieldErrors?.newPassword?.[0]
                      ? [
                          {
                            message:
                              setPasswordState.fieldErrors.newPassword[0],
                          },
                        ]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>

            <Field
              data-invalid={
                Boolean(setPasswordState.fieldErrors?.confirmPassword) ||
                undefined
              }
            >
              <FieldLabel htmlFor="security-set-confirm-password">
                Confirm password
              </FieldLabel>
              <FieldContent>
                <PasswordInput
                  autoComplete="new-password"
                  disabled={isSetPasswordPending}
                  id="security-set-confirm-password"
                  name="confirmPassword"
                  placeholder="Re-enter your new password"
                  required
                />
                <FieldError
                  errors={
                    setPasswordState.fieldErrors?.confirmPassword?.[0]
                      ? [
                          {
                            message:
                              setPasswordState.fieldErrors.confirmPassword[0],
                          },
                        ]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>
          </FieldGroup>

          <div className="flex justify-start">
            <Button disabled={isSetPasswordPending} type="submit">
              {isSetPasswordPending ? (
                <>
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                  Setting password...
                </>
              ) : (
                <>
                  <KeyRound data-icon="inline-start" />
                  Set password
                </>
              )}
            </Button>
          </div>
        </form>
      )}
    </AccountSection>
  );
}
