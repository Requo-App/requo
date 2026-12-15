"use client";

import type { Dispatch, SetStateAction } from "react";
import { toast } from "@/components/shared/notify";

import type { OnboardingDraft } from "@/features/onboarding/helpers";
import type { OnboardingFieldName } from "@/features/onboarding/types";

import {
  getFieldValidationError,
  lastOnboardingStepIndex,
  onboardingSteps,
} from "./types";
import type { SlugAvailability } from "./use-slug-availability";

/** Step validation and navigation: continue/back/select plus first-invalid lookup. */
export function useOnboardingStepNavigation({
  currentStep,
  currentStepMeta,
  currentStepId,
  draft,
  lastNameOptional,
  slugAvailability,
  setCurrentStep,
  setFieldErrors,
}: {
  currentStep: number;
  currentStepMeta: (typeof onboardingSteps)[number];
  currentStepId: string;
  draft: OnboardingDraft;
  lastNameOptional: boolean;
  slugAvailability: SlugAvailability;
  setCurrentStep: Dispatch<SetStateAction<number>>;
  setFieldErrors: Dispatch<
    SetStateAction<Partial<Record<OnboardingFieldName, string>>>
  >;
}) {
  function validateFields(fields: readonly OnboardingFieldName[]) {
    const nextErrors: Partial<Record<OnboardingFieldName, string>> = {};

    for (const field of fields) {
      const error = getFieldValidationError(field, draft, {
        lastNameOptional,
      });

      if (error) {
        nextErrors[field] = error;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors((currentErrors) => ({
        ...currentErrors,
        ...nextErrors,
      }));

      const firstError = Object.values(nextErrors)[0];

      if (firstError) {
        toast.error(firstError);
      }

      return false;
    }

    return true;
  }

  function getFirstInvalidStepIndex() {
    for (const [index, step] of onboardingSteps.entries()) {
      if (!validateFields(step.fields)) {
        return index;
      }
    }

    return -1;
  }

  function handleContinue() {
    if (!validateFields(currentStepMeta.fields)) {
      return;
    }

    if (currentStepId === "business" && slugAvailability === "taken") {
      toast.error("That URL is already taken. Choose a different one.");
      return;
    }

    setCurrentStep((step) => Math.min(step + 1, lastOnboardingStepIndex));
  }

  function handleBack() {
    setCurrentStep((step) => Math.max(step - 1, 0));
  }

  function handleStepSelect(nextStep: number) {
    if (nextStep >= currentStep) {
      return;
    }

    setCurrentStep(nextStep);
  }

  return {
    getFirstInvalidStepIndex,
    handleBack,
    handleContinue,
    handleStepSelect,
  };
}
