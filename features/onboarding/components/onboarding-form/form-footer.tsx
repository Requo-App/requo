"use client";

import { FormActions } from "@/components/shared/form-layout";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

import { lastOnboardingStepIndex } from "./types";

/** Back / Continue / Finish actions for the current onboarding step. */
export function OnboardingFormFooter({
  currentStep,
  isPending,
  onBack,
  onContinue,
}: {
  currentStep: number;
  isPending: boolean;
  onBack: () => void;
  onContinue: () => void;
}) {
  return (
          <FormActions
            align={currentStep === 0 ? "end" : "between"}
            className="pt-0"
          >
            {currentStep > 0 ? (
              <Button
                disabled={isPending}
                onClick={onBack}
                size="sm"
                type="button"
                variant="ghost"
              >
                Back
              </Button>
            ) : null}

            {currentStep < lastOnboardingStepIndex ? (
              <Button
                key="continue"
                disabled={isPending}
                onClick={onContinue}
                size="sm"
                type="button"
              >
                Continue
              </Button>
            ) : (
              <Button key="finish" disabled={isPending} size="sm" type="submit">
                {isPending ? (
                  <>
                    <Spinner data-icon="inline-start" aria-hidden="true" />
                    Finishing setup...
                  </>
                ) : (
                  "Finish setup"
                )}
              </Button>
            )}
          </FormActions>
  );
}
