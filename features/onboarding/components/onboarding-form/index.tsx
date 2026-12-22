"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  clearOnboardingDraft,
  createEmptyOnboardingDraft,
  getRecommendedStarterWorkflowForBusinessType,
  resolveOnboardingCurrencyChange,
  type OnboardingDraft,
} from "@/features/onboarding/helpers";
import type {
  OnboardingActionState,
  OnboardingFieldName,
} from "@/features/onboarding/types";
import { detectBrowserCountryCode } from "@/features/businesses/locale";
import { useActionStateWithSonner } from "@/hooks/use-action-state-with-sonner";
import { slugifyPublicName } from "@/lib/slugs";

import { BusinessStep } from "./business-step";
import { ServicesStep } from "./services-step";
import { SetupLoadingOverlay } from "./setup-loading-overlay";
import { WorkflowStep } from "./workflow-step";
import { useOnboardingAvatarHandlers } from "./use-avatar-handlers";
import { useOnboardingDraftActions } from "./use-draft-actions";
import { useOnboardingDraftPersistence } from "./use-draft-persistence";
import { useOnboardingSlugAvailability } from "./use-slug-availability";
import { useOnboardingStepNavigation } from "./use-step-navigation";
import { OnboardingStepHeader } from "./step-header";
import { OnboardingFormFooter } from "./form-footer";
import {
  lastOnboardingStepIndex,
  onboardingSteps,
  type OnboardingFormProps,
} from "./types";

const initialState: OnboardingActionState = {};

export function OnboardingForm({
  action,
  detectedCountryCode,
  initialProfile,
  plan = "free",
  lastNameOptional = false,
}: OnboardingFormProps) {
  const [state, formAction, isPending] = useActionStateWithSonner(
    action,
    initialState,
  );
  const [currentStep, setCurrentStep] = useState(0);
  const [draft, setDraft] = useState<OnboardingDraft>(() => ({
    ...createEmptyOnboardingDraft(),
    ...(detectedCountryCode
      ? {
          countryCode: detectedCountryCode,
          defaultCurrency: resolveOnboardingCurrencyChange({
            currentCurrency: "",
            previousCountryCode: "",
            nextCountryCode: detectedCountryCode,
          }),
        }
      : {}),
    ...(initialProfile
      ? {
          firstName: initialProfile.firstName,
          lastName: initialProfile.lastName,
        }
      : {}),
  }));
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(
    initialProfile?.avatarUrl ?? null,
  );
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const businessAvatarInputRef = useRef<HTMLInputElement>(null);
  const [businessAvatarPreviewUrl, setBusinessAvatarPreviewUrl] = useState<string | null>(null);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<OnboardingFieldName, string>>
  >({});
  const [isDraftHydrated, setIsDraftHydrated] = useState(false);
  const currentStepMeta = onboardingSteps[currentStep];
  const currentStepId = currentStepMeta.id;
  const recommendedWorkflow = useMemo(
    () => getRecommendedStarterWorkflowForBusinessType(draft.businessType),
    [draft.businessType],
  );

  const { checkSlugAvailability, slugAvailability } =
    useOnboardingSlugAvailability();

  useOnboardingDraftPersistence({
    currentStep,
    draft,
    isDraftHydrated,
    setCurrentStep,
    setDraft,
    setFieldErrors,
    setIsDraftHydrated,
    state,
  });

  const {
    handleAddService,
    handleBusinessTypeChange,
    handleCountryChange,
    handleRemoveService,
    handleServiceNameChange,
    updateField,
  } = useOnboardingDraftActions({ draft, setDraft, setFieldErrors });

  // Browser-locale fallback when server geo-detection found no country:
  // preselect from navigator.languages once, only while the country is
  // still unset (a restored draft or an explicit pick always wins).
  const latestCountryCodeRef = useRef(draft.countryCode);
  latestCountryCodeRef.current = draft.countryCode;
  useEffect(() => {
    if (detectedCountryCode || latestCountryCodeRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (latestCountryCodeRef.current) {
        return;
      }
      const region = detectBrowserCountryCode(navigator.languages ?? []);
      if (region) {
        handleCountryChange(region);
      }
    }, 0);
    return () => window.clearTimeout(timer);
    // Mount-only fallback; detectedCountryCode/handleCountryChange are
    // stable for the form's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const {
    getFirstInvalidStepIndex,
    handleBack,
    handleContinue,
    handleStepSelect,
  } = useOnboardingStepNavigation({
    currentStep,
    currentStepId,
    currentStepMeta,
    draft,
    lastNameOptional,
    setCurrentStep,
    setFieldErrors,
    slugAvailability,
  });

  const { handleAvatarSelection, handleBusinessAvatarSelection } =
    useOnboardingAvatarHandlers({
      setAvatarPreviewUrl,
      setBusinessAvatarPreviewUrl,
    });

  return (
    <>
      <form
        action={formAction}
        className="mx-auto w-full max-w-5xl"
        onSubmit={(event) => {
          if (currentStep < lastOnboardingStepIndex) {
            event.preventDefault();
            handleContinue();
            return;
          }

          const firstInvalidStepIndex = getFirstInvalidStepIndex();

          if (firstInvalidStepIndex >= 0) {
            event.preventDefault();
            setCurrentStep(firstInvalidStepIndex);
            return;
          }

          // Clear session storage before submitting so the draft doesn't
          // persist for the next user session on this browser.
          clearOnboardingDraft();
        }}
      >
        <input name="firstName" type="hidden" value={draft.firstName} />
        <input name="lastName" type="hidden" value={draft.lastName} />
        <input name="businessName" type="hidden" value={draft.businessName} />
        <input name="businessSlug" type="hidden" value={draft.businessSlug} />
        <input name="businessType" type="hidden" value={draft.businessType} />
        <input name="countryCode" type="hidden" value={draft.countryCode} />
        <input
          name="defaultCurrency"
          type="hidden"
          value={draft.defaultCurrency}
        />
        <input
          name="customerContactChannel"
          type="hidden"
          value={draft.customerContactChannel}
        />
        <input
          name="starterWorkflow"
          type="hidden"
          value={draft.starterWorkflow}
        />
        <input
          name="services"
          type="hidden"
          value={JSON.stringify(draft.services)}
        />
        <input name="jobTitle" type="hidden" value={draft.jobTitle} />
        <input name="companySize" type="hidden" value={draft.companySize} />
        <input
          name="referralSource"
          type="hidden"
          value={draft.referralSource}
        />

        <div className="flex w-full flex-col gap-5">
          <OnboardingStepHeader
            currentStep={currentStep}
            currentStepMeta={currentStepMeta}
            onStepSelect={handleStepSelect}
          />

          {state.error ? (
            <Alert className="mx-auto w-full max-w-3xl">
              <AlertTitle>Setup hit a problem</AlertTitle>
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          ) : null}

          <div className="motion-enter min-w-0" key={currentStepId}>
            {currentStepId === "business" ? (
              <BusinessStep
                avatarInputRef={avatarInputRef}
                avatarPreviewUrl={avatarPreviewUrl}
                businessAvatarInputRef={businessAvatarInputRef}
                businessAvatarPreviewUrl={businessAvatarPreviewUrl}
                checkSlugAvailability={checkSlugAvailability}
                draft={draft}
                fieldErrors={fieldErrors}
                handleAvatarSelection={handleAvatarSelection}
                handleBusinessAvatarSelection={handleBusinessAvatarSelection}
                handleBusinessTypeChange={handleBusinessTypeChange}
                handleCountryChange={handleCountryChange}
                isDraftHydrated={isDraftHydrated}
                isPending={isPending}
                lastNameOptional={lastNameOptional}
                setSlugManuallyEdited={setSlugManuallyEdited}
                slugAvailability={slugAvailability}
                slugManuallyEdited={slugManuallyEdited}
                slugifyPublicName={slugifyPublicName}
                updateField={updateField}
              />
            ) : null}

            {currentStepId === "workflow" ? (
              <WorkflowStep
                draft={draft}
                fieldErrors={fieldErrors}
                isPending={isPending}
                recommendedWorkflow={recommendedWorkflow}
                updateField={updateField}
              />
            ) : null}

            {currentStepId === "services" ? (
              <ServicesStep
                draft={draft}
                fieldError={fieldErrors.services}
                isPending={isPending}
                onAddService={handleAddService}
                onNameChange={handleServiceNameChange}
                onRemoveService={handleRemoveService}
                plan={plan}
              />
            ) : null}
          </div>

          <OnboardingFormFooter
            currentStep={currentStep}
            isPending={isPending}
            onBack={handleBack}
            onContinue={handleContinue}
          />
        </div>
      </form>

      {isPending && currentStep === lastOnboardingStepIndex ? (
        <SetupLoadingOverlay />
      ) : null}
    </>
  );
}
