"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  FloatingFormActions,
  useFloatingUnsavedChanges,
} from "@/components/shared/floating-form-actions";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import {
  FieldError,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type {
  AccountDeleteActionState,
  AccountPasswordActionState,
  AccountProfileActionState,
  AccountProfileView,
  AccountSecurityView,
  AccountSessionActionState,
} from "@/features/account/types";
import {
  getDisplayFirstName,
  joinFullName,
  splitFullName,
} from "@/features/account/name";
import { useDeferredRefresh } from "@/hooks/use-deferred-refresh";

import { ProfileAvatarField } from "./profile-settings-form-avatar";
import { PasswordSection } from "./profile-settings-form-password";
import { DevicesSection } from "./profile-settings-form-devices";
import { DeleteAccountSection } from "./profile-settings-form-delete";
import { AccountSection } from "./profile-settings-form-section";

type ProfileSettingsFormProps = {
  action: (
    state: AccountProfileActionState,
    formData: FormData,
  ) => Promise<AccountProfileActionState>;
  changePasswordAction: (
    state: AccountPasswordActionState,
    formData: FormData,
  ) => Promise<AccountPasswordActionState>;
  setPasswordAction: (
    state: AccountPasswordActionState,
    formData: FormData,
  ) => Promise<AccountPasswordActionState>;
  revokeSessionAction: (
    state: AccountSessionActionState,
    formData: FormData,
  ) => Promise<AccountSessionActionState>;
  revokeOtherSessionsAction: (
    state: AccountSessionActionState,
    formData: FormData,
  ) => Promise<AccountSessionActionState>;
  deleteAccountAction: (
    state: AccountDeleteActionState,
    formData: FormData,
  ) => Promise<AccountDeleteActionState>;
  profile: AccountProfileView;
  security: AccountSecurityView;
};

const initialProfileState: AccountProfileActionState = {};

export function ProfileSettingsForm({
  action,
  changePasswordAction,
  setPasswordAction,
  revokeSessionAction,
  revokeOtherSessionsAction,
  deleteAccountAction,
  profile,
  security,
}: ProfileSettingsFormProps) {
  const { scheduleRefresh } = useDeferredRefresh();
  const [state, formAction, isPending] = useActionStateWithSonner(
    action,
    initialProfileState,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [hasPendingAvatar, setHasPendingAvatar] = useState(false);
  const [avatarResetSignal, setAvatarResetSignal] = useState(0);
  const initialName =
    profile.firstName || profile.lastName
      ? {
          firstName: (profile.firstName ?? "").trim(),
          lastName: (profile.lastName ?? "").trim(),
        }
      : splitFullName(profile.fullName);
  const [firstName, setFirstName] = useState(initialName.firstName);
  const [lastName, setLastName] = useState(initialName.lastName);
  const displayFirstName =
    getDisplayFirstName({
      firstName,
      fullName: profile.fullName,
      fallback: profile.fullName,
    }) || profile.fullName;
  const fullNameError = state.fieldErrors?.fullName?.[0];

  const hasNameChanges =
    firstName.trim() !== initialName.firstName ||
    lastName.trim() !== initialName.lastName;
  const hasUnsavedChanges =
    hasNameChanges || removeAvatar || hasPendingAvatar;
  const { shouldRenderFloatingActions, floatingActionsState } =
    useFloatingUnsavedChanges(hasUnsavedChanges);

  useEffect(() => {
    if (!state.success) {
      return;
    }

    scheduleRefresh();
  }, [scheduleRefresh, state.success]);

  function handleCancelChanges() {
    formRef.current?.reset();
    setFirstName(initialName.firstName);
    setLastName(initialName.lastName);
    setRemoveAvatar(false);
    setHasPendingAvatar(false);
    setAvatarResetSignal((current) => current + 1);
  }

  return (
    <div className="mx-auto flex w-full max-w-[36rem] min-w-0 flex-col gap-10">
      <form action={formAction} ref={formRef}>
        <input name="removeAvatar" type="hidden" value={String(removeAvatar)} />
        <input
          name="fullName"
          type="hidden"
          value={joinFullName(firstName, lastName)}
        />

        <div className="flex flex-col gap-10">
          <AccountSection
            title="Picture"
          >
            <ProfileAvatarField
              disabled={isPending}
              displayName={displayFirstName}
              fieldError={state.fieldErrors?.avatar?.[0]}
              hasUploadedAvatar={Boolean(profile.avatarStoragePath)}
              initialAvatarSrc={profile.avatarSrc}
              onPendingChange={setHasPendingAvatar}
              oauthAvatarSrc={profile.oauthAvatarSrc}
              removeAvatar={removeAvatar}
              onRemoveAvatarChange={setRemoveAvatar}
              resetSignal={avatarResetSignal}
            />
            <p className="text-sm text-muted-foreground">
              We support square JPG, PNG, and WEBP avatars up to 2 MB.
            </p>
          </AccountSection>

          <AccountSection
            title="Name"
            description="Your first name is shown across Requo. Last name is optional."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <label
                  className="text-xs text-muted-foreground"
                  htmlFor="account-first-name"
                >
                  First Name
                </label>
                <Input
                  aria-invalid={Boolean(fullNameError) || undefined}
                  disabled={isPending}
                  id="account-first-name"
                  maxLength={60}
                  onChange={(event) => setFirstName(event.target.value)}
                  placeholder="Mark"
                  value={firstName}
                />
              </div>
              <div className="grid gap-1.5">
                <label
                  className="text-xs text-muted-foreground"
                  htmlFor="account-last-name"
                >
                  Last Name{" "}
                  <span className="font-normal">(optional)</span>
                </label>
                <Input
                  aria-invalid={Boolean(fullNameError) || undefined}
                  disabled={isPending}
                  id="account-last-name"
                  maxLength={60}
                  onChange={(event) => setLastName(event.target.value)}
                  placeholder="Optional"
                  value={lastName}
                />
              </div>
            </div>
            <FieldError
              errors={fullNameError ? [{ message: fullNameError }] : undefined}
            />
          </AccountSection>

          <AccountSection
            title="Email"
            description="The email associated to your account"
          >
            <div className="grid gap-1.5">
              <label
                className="sr-only"
                htmlFor="account-email"
              >
                Email
              </label>
              <Input
                disabled
                id="account-email"
                readOnly
                value={profile.email}
              />
            </div>
          </AccountSection>
        </div>

        <FloatingFormActions
          disableSubmit={!hasUnsavedChanges}
          isPending={isPending}
          message="You have unsaved profile changes."
          onCancel={handleCancelChanges}
          state={floatingActionsState}
          submitLabel="Save profile"
          submitPendingLabel="Saving profile..."
          visible={shouldRenderFloatingActions}
        />
      </form>

      <PasswordSection
        changePasswordAction={changePasswordAction}
        hasPassword={security.hasPassword}
        setPasswordAction={setPasswordAction}
      />

      <DevicesSection
        revokeOtherSessionsAction={revokeOtherSessionsAction}
        revokeSessionAction={revokeSessionAction}
        sessions={security.activeSessions}
      />

      <DeleteAccountSection
        deleteAccountAction={deleteAccountAction}
        security={security}
      />
    </div>
  );
}
