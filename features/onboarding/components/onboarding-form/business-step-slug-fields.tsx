"use client";

import {
  Field,
  FieldContent,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { OnboardingDraft } from "@/features/onboarding/helpers";
import type { OnboardingFieldName } from "@/features/onboarding/types";
import { cn } from "@/lib/utils";

import { onboardingInputClassName } from "./types";
import type { SlugAvailability } from "./use-slug-availability";

/** Business name (with auto-slug) and public URL fields. */
export function BusinessStepSlugFields({
  draft,
  fieldErrors,
  isPending,
  isDraftHydrated,
  slugAvailability,
  slugManuallyEdited,
  setSlugManuallyEdited,
  updateField,
  checkSlugAvailability,
  slugifyPublicName,
}: {
  draft: OnboardingDraft;
  fieldErrors: Partial<Record<OnboardingFieldName, string>>;
  isPending: boolean;
  isDraftHydrated: boolean;
  slugAvailability: SlugAvailability;
  slugManuallyEdited: boolean;
  setSlugManuallyEdited: (value: boolean) => void;
  updateField: <FieldName extends OnboardingFieldName>(
    field: FieldName,
    value: OnboardingDraft[FieldName],
  ) => void;
  checkSlugAvailability: (slug: string) => void;
  slugifyPublicName: (value: string) => string;
}) {
  return (
    <>
        <Field
          data-invalid={Boolean(fieldErrors.businessName) || undefined}
        >
          <FieldLabel htmlFor="onboarding-business-name">
            Business name
          </FieldLabel>
          <FieldContent>
            <Input
              aria-invalid={
                Boolean(fieldErrors.businessName) || undefined
              }
              autoFocus={isDraftHydrated}
              className={onboardingInputClassName}
              disabled={isPending}
              id="onboarding-business-name"
              maxLength={80}
              minLength={2}
              onChange={(event) => {
                const name = event.currentTarget.value;
                updateField("businessName", name);
                if (!slugManuallyEdited) {
                  const autoSlug = name.trim()
                    ? slugifyPublicName(name)
                    : "";
                  updateField("businessSlug", autoSlug);
                  checkSlugAvailability(autoSlug);
                }
              }}
              placeholder="Northline Print Studio"
              required
              value={draft.businessName}
            />
          </FieldContent>
        </Field>

        <Field
          data-invalid={Boolean(fieldErrors.businessSlug) || slugAvailability === "taken" || undefined}
        >
          <FieldLabel htmlFor="onboarding-business-slug">
            Public URL
          </FieldLabel>
          <FieldContent>
            <div
              className={cn(
                "control-surface flex h-9 items-center rounded-md border px-3 text-sm transition-colors",
                (Boolean(fieldErrors.businessSlug) || slugAvailability === "taken") && "border-destructive",
                isPending && "opacity-60",
              )}
            >
              <span className="shrink-0 select-none text-sm text-muted-foreground">
                /businesses/
              </span>
              <input
                aria-invalid={
                  Boolean(fieldErrors.businessSlug) || slugAvailability === "taken" || undefined
                }
                className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/50"
                disabled={isPending}
                id="onboarding-business-slug"
                maxLength={60}
                onChange={(event) => {
                  setSlugManuallyEdited(true);
                  const nextSlug = event.currentTarget.value
                    .toLowerCase()
                    .replace(/[^a-z0-9-]/g, "-")
                    .replace(/--+/g, "-")
                    .replace(/^-|-$/g, "");
                  updateField("businessSlug", nextSlug);
                  checkSlugAvailability(nextSlug);
                }}
                placeholder="your-business"
                value={draft.businessSlug}
              />
            </div>
            {slugAvailability === "taken" ? (
              <p className="mt-1.5 text-sm text-destructive-ink">
                This URL is already taken. Try a different one.
              </p>
            ) : slugAvailability === "available" && draft.businessSlug.length >= 2 ? (
              <p className="mt-1.5 text-sm text-primary-ink">
                Available
              </p>
            ) : null}
          </FieldContent>
        </Field>
    </>
  );
}
