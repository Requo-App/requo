"use client";

import type { ChangeEvent, RefObject } from "react";
import { Camera } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Field,
  FieldContent,
  FieldLabel,
} from "@/components/ui/field";
import type { OnboardingDraft } from "@/features/onboarding/helpers";
import { cn } from "@/lib/utils";

import { getInitials } from "./types";

/** Business logo upload field. */
export function BusinessStepLogoField({
  draft,
  businessAvatarPreviewUrl,
  businessAvatarInputRef,
  isPending,
  handleBusinessAvatarSelection,
}: {
  draft: OnboardingDraft;
  businessAvatarPreviewUrl: string | null;
  businessAvatarInputRef: RefObject<HTMLInputElement | null>;
  isPending: boolean;
  handleBusinessAvatarSelection: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
        <Field>
          <FieldLabel>Business logo</FieldLabel>
          <FieldContent>
            <div className="flex items-center gap-5">
              <div className="group relative">
                <input
                  ref={businessAvatarInputRef}
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={isPending}
                  id="onboarding-business-avatar"
                  name="businessAvatar"
                  onChange={handleBusinessAvatarSelection}
                  type="file"
                />
                <Avatar className="size-20 rounded-xl border border-border/75 shadow-sm">
                  <AvatarImage
                    alt="Business logo preview"
                    className="rounded-xl"
                    src={businessAvatarPreviewUrl ?? undefined}
                  />
                  <AvatarFallback className="rounded-xl text-lg">
                    {getInitials(draft.businessName || "?")}
                  </AvatarFallback>
                </Avatar>
                <label
                  className={cn(
                    "absolute inset-0 flex cursor-pointer items-end justify-end rounded-xl focus-within:outline-none",
                    isPending &&
                      "pointer-events-none cursor-default opacity-60",
                  )}
                  htmlFor="onboarding-business-avatar"
                  role="button"
                  tabIndex={isPending ? -1 : 0}
                >
                  <span className="motion-transition absolute inset-0 rounded-xl bg-foreground/0 sm:group-hover:bg-foreground/10" />
                  <span className="control-surface relative mr-0.5 mb-0.5 inline-flex size-8 items-center justify-center rounded-full border text-foreground">
                    <Camera className="size-3.5" />
                    <span className="sr-only">Upload logo</span>
                  </span>
                </label>
              </div>
              <div className="text-sm text-muted-foreground">
                <p>Upload a business logo.</p>
                <p>JPG, PNG, or WEBP. Max 2 MB.</p>
              </div>
            </div>
          </FieldContent>
        </Field>
  );
}
