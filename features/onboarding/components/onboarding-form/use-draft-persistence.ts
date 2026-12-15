"use client";

import { useEffect, type Dispatch, type SetStateAction } from "react";

import {
  onboardingSessionStorageKey,
  type OnboardingDraft,
} from "@/features/onboarding/helpers";
import type {
  OnboardingActionState,
  OnboardingFieldName,
} from "@/features/onboarding/types";

import {
  clampStepIndex,
  lastOnboardingStepIndex,
  mapServerFieldErrors,
  sanitizeDraft,
} from "./types";

/**
 * Draft sessionStorage lifecycle: restore on mount, persist on change,
 * fold server field errors in, and re-persist after a failed submit.
 */
export function useOnboardingDraftPersistence({
  state,
  currentStep,
  draft,
  isDraftHydrated,
  setCurrentStep,
  setDraft,
  setFieldErrors,
  setIsDraftHydrated,
}: {
  state: OnboardingActionState;
  currentStep: number;
  draft: OnboardingDraft;
  isDraftHydrated: boolean;
  setCurrentStep: Dispatch<SetStateAction<number>>;
  setDraft: Dispatch<SetStateAction<OnboardingDraft>>;
  setFieldErrors: Dispatch<
    SetStateAction<Partial<Record<OnboardingFieldName, string>>>
  >;
  setIsDraftHydrated: Dispatch<SetStateAction<boolean>>;
}) {
  useEffect(() => {
    try {
      const storedValue = window.sessionStorage.getItem(
        onboardingSessionStorageKey,
      );

      if (storedValue) {
        const parsedValue = JSON.parse(storedValue) as {
          currentStep?: number;
          draft?: Partial<OnboardingDraft>;
        };

        setDraft((currentDraft) => ({
          ...currentDraft,
          ...sanitizeDraft(parsedValue.draft),
        }));
        setCurrentStep(
          clampStepIndex(parsedValue.currentStep ?? 0, lastOnboardingStepIndex),
        );
      }
    } catch (error) {
      console.error("Failed to restore onboarding draft.", error);
    } finally {
      setIsDraftHydrated(true);
    }
  }, [setCurrentStep, setDraft, setIsDraftHydrated]);

  useEffect(() => {
    if (!isDraftHydrated) {
      return;
    }

    try {
      window.sessionStorage.setItem(
        onboardingSessionStorageKey,
        JSON.stringify({
          currentStep,
          draft,
        }),
      );
    } catch (error) {
      console.error("Failed to save onboarding draft.", error);
    }
  }, [currentStep, draft, isDraftHydrated]);

  useEffect(() => {
    if (!state.fieldErrors) {
      return;
    }

    setFieldErrors((currentErrors) => ({
      ...currentErrors,
      ...mapServerFieldErrors(state.fieldErrors),
    }));
  }, [state.fieldErrors, setFieldErrors]);

  // Re-persist draft to sessionStorage if the server action returned an error
  // (we clear sessionStorage optimistically before submit).
  useEffect(() => {
    if (!isDraftHydrated) {
      return;
    }

    if (state.error || state.fieldErrors) {
      try {
        window.sessionStorage.setItem(
          onboardingSessionStorageKey,
          JSON.stringify({ currentStep, draft }),
        );
      } catch {
        // Ignore write failures
      }
    }
  }, [state.error, state.fieldErrors, isDraftHydrated, currentStep, draft]);
}
