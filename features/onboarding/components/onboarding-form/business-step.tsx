
import {
  FieldGroup,
} from "@/components/ui/field";
import type { OnboardingDraft } from "@/features/onboarding/helpers";
import type { OnboardingFieldName } from "@/features/onboarding/types";

import { BusinessStepNameFields } from "./business-step-name-fields";
import { BusinessStepLogoField } from "./business-step-logo-field";
import { BusinessStepSlugFields } from "./business-step-slug-fields";
import { BusinessStepLocaleFields } from "./business-step-locale-fields";

type BusinessStepProps = {
  draft: OnboardingDraft;
  fieldErrors: Partial<Record<OnboardingFieldName, string>>;
  isPending: boolean;
  isDraftHydrated: boolean;
  lastNameOptional?: boolean;
  slugAvailability: "idle" | "checking" | "available" | "taken";
  slugManuallyEdited: boolean;
  businessAvatarPreviewUrl: string | null;
  businessAvatarInputRef: React.RefObject<HTMLInputElement | null>;
  avatarPreviewUrl: string | null;
  avatarInputRef: React.RefObject<HTMLInputElement | null>;
  updateField: <FieldName extends OnboardingFieldName>(
    field: FieldName,
    value: OnboardingDraft[FieldName],
  ) => void;
  handleCountryChange: (countryCode: string) => void;
  handleBusinessTypeChange: (value: string) => void;
  handleBusinessAvatarSelection: (event: React.ChangeEvent<HTMLInputElement>) => void;
  handleAvatarSelection: (event: React.ChangeEvent<HTMLInputElement>) => void;
  setSlugManuallyEdited: (value: boolean) => void;
  checkSlugAvailability: (slug: string) => void;
  slugifyPublicName: (name: string) => string;
};

export function BusinessStep({
  draft,
  fieldErrors,
  isPending,
  isDraftHydrated,
  lastNameOptional = false,
  slugAvailability,
  slugManuallyEdited,
  businessAvatarPreviewUrl,
  businessAvatarInputRef,
  avatarPreviewUrl,
  avatarInputRef,
  updateField,
  handleCountryChange,
  handleBusinessTypeChange,
  handleBusinessAvatarSelection,
  handleAvatarSelection,
  setSlugManuallyEdited,
  checkSlugAvailability,
  slugifyPublicName,
}: BusinessStepProps) {
  const showNameFields =
    !draft.firstName || (!draft.lastName && !lastNameOptional);

  return (
    <div className="mx-auto w-full max-w-md py-4">
      <FieldGroup>
        {showNameFields ? (
          <BusinessStepNameFields
            avatarInputRef={avatarInputRef}
            avatarPreviewUrl={avatarPreviewUrl}
            draft={draft}
            fieldErrors={fieldErrors}
            handleAvatarSelection={handleAvatarSelection}
            isDraftHydrated={isDraftHydrated}
            isPending={isPending}
            lastNameOptional={lastNameOptional}
            updateField={updateField}
          />
        ) : null}

        <BusinessStepLogoField
          businessAvatarInputRef={businessAvatarInputRef}
          businessAvatarPreviewUrl={businessAvatarPreviewUrl}
          draft={draft}
          handleBusinessAvatarSelection={handleBusinessAvatarSelection}
          isPending={isPending}
        />

        <BusinessStepSlugFields
          checkSlugAvailability={checkSlugAvailability}
          draft={draft}
          fieldErrors={fieldErrors}
          isDraftHydrated={isDraftHydrated}
          isPending={isPending}
          setSlugManuallyEdited={setSlugManuallyEdited}
          slugAvailability={slugAvailability}
          slugifyPublicName={slugifyPublicName}
          slugManuallyEdited={slugManuallyEdited}
          updateField={updateField}
        />

        <BusinessStepLocaleFields
          draft={draft}
          fieldErrors={fieldErrors}
          handleBusinessTypeChange={handleBusinessTypeChange}
          handleCountryChange={handleCountryChange}
          isPending={isPending}
          updateField={updateField}
        />
      </FieldGroup>
    </div>
  );
}
