"use client";

import { OnboardingStepper } from "@/features/onboarding/components/onboarding-stepper";

import { onboardingSteps } from "./types";

/** Step title/body plus the progress stepper. */
export function OnboardingStepHeader({
  currentStep,
  currentStepMeta,
  onStepSelect,
}: {
  currentStep: number;
  currentStepMeta: (typeof onboardingSteps)[number];
  onStepSelect: (nextStep: number) => void;
}) {
  return (
    <>
          <div className="flex flex-col items-center gap-1.5 text-center">
            <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {currentStepMeta.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              {currentStepMeta.body}
            </p>
          </div>

          <OnboardingStepper
            currentStep={currentStep}
            items={onboardingSteps}
            onStepSelect={onStepSelect}
          />
    </>
  );
}
