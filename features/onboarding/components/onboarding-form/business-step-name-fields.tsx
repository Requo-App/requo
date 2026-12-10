"use client";

import type { ChangeEvent, RefObject } from "react";
import { Camera } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Field,
  FieldContent,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { OnboardingDraft } from "@/features/onboarding/helpers";
import type { OnboardingFieldName } from "@/features/onboarding/types";
import { cn } from "@/lib/utils";

import { getInitials, onboardingInputClassName } from "./types";

/** Profile photo + first/last name fields (shown until the name is complete). */
export function BusinessStepNameFields({
  draft,
  fieldErrors,
  isPending,
  isDraftHydrated,
  lastNameOptional,
  avatarPreviewUrl,
  avatarInputRef,
  handleAvatarSelection,
  updateField,
}: {
  draft: OnboardingDraft;
  fieldErrors: Partial<Record<OnboardingFieldName, string>>;
  isPending: boolean;
  isDraftHydrated: boolean;
  lastNameOptional: boolean;
  avatarPreviewUrl: string | null;
  avatarInputRef: RefObject<HTMLInputElement | null>;
  handleAvatarSelection: (event: ChangeEvent<HTMLInputElement>) => void;
  updateField: <FieldName extends OnboardingFieldName>(
    field: FieldName,
    value: OnboardingDraft[FieldName],
  ) => void;
}) {
  return (
    <>
            <Field>
              <FieldLabel>Profile photo</FieldLabel>
              <FieldContent>
                <div className="flex items-center gap-5">
                  <div className="group relative">
                    <input
                      ref={avatarInputRef}
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={isPending}
                      id="onboarding-avatar"
                      name="avatar"
                      onChange={handleAvatarSelection}
                      type="file"
                    />
                    <Avatar className="size-20 border border-border/75 shadow-sm">
                      <AvatarImage
                        alt="Profile photo preview"
                        src={avatarPreviewUrl ?? undefined}
                      />
                      <AvatarFallback className="text-lg">
                        {getInitials(
                          draft.firstName || draft.lastName
                            ? `${draft.firstName} ${draft.lastName}`
                            : "?",
                        )}
                      </AvatarFallback>
                    </Avatar>
                    <label
                      className={cn(
                        "absolute inset-0 flex cursor-pointer items-end justify-end rounded-full focus-within:outline-none",
                        isPending &&
                          "pointer-events-none cursor-default opacity-60",
                      )}
                      htmlFor="onboarding-avatar"
                      role="button"
                      tabIndex={isPending ? -1 : 0}
                    >
                      <span className="motion-transition absolute inset-0 rounded-full bg-foreground/0 sm:group-hover:bg-foreground/10" />
                      <span className="control-surface relative mr-0.5 mb-0.5 inline-flex size-8 items-center justify-center rounded-full border text-foreground">
                        <Camera className="size-3.5" />
                        <span className="sr-only">Upload photo</span>
                      </span>
                    </label>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    <p>Upload a profile photo.</p>
                    <p>JPG, PNG, or WEBP. Max 2 MB.</p>
                  </div>
                </div>
              </FieldContent>
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                data-invalid={
                  Boolean(fieldErrors.firstName) || undefined
                }
              >
                <FieldLabel htmlFor="onboarding-first-name">
                  First name
                </FieldLabel>
                <FieldContent>
                  <Input
                    aria-invalid={
                      Boolean(fieldErrors.firstName) || undefined
                    }
                    autoFocus={isDraftHydrated && !draft.firstName}
                    className={onboardingInputClassName}
                    disabled={isPending}
                    id="onboarding-first-name"
                    maxLength={60}
                    minLength={1}
                    onChange={(event) =>
                      updateField(
                        "firstName",
                        event.currentTarget.value,
                      )
                    }
                    placeholder="Alicia"
                    required
                    value={draft.firstName}
                  />
                </FieldContent>
              </Field>

              <Field
                data-invalid={
                  Boolean(fieldErrors.lastName) || undefined
                }
              >
                <FieldLabel htmlFor="onboarding-last-name">
                  Last name{" "}
                  {lastNameOptional ? (
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  ) : null}
                </FieldLabel>
                <FieldContent>
                  <Input
                    aria-invalid={
                      Boolean(fieldErrors.lastName) || undefined
                    }
                    className={onboardingInputClassName}
                    disabled={isPending}
                    id="onboarding-last-name"
                    maxLength={60}
                    minLength={lastNameOptional ? 0 : 1}
                    onChange={(event) =>
                      updateField(
                        "lastName",
                        event.currentTarget.value,
                      )
                    }
                    placeholder={
                      lastNameOptional ? "Optional" : "Cruz"
                    }
                    required={!lastNameOptional}
                    value={draft.lastName}
                  />
                </FieldContent>
              </Field>
            </div>
    </>
  );
}
