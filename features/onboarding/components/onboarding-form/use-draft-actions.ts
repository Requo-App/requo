"use client";

import type { Dispatch, SetStateAction } from "react";

import {
  getRecommendedStarterWorkflowForBusinessType,
  resolveFirstServiceNameOnTypeChange,
  resolveOnboardingCurrencyChange,
  type OnboardingDraft,
} from "@/features/onboarding/helpers";
import type { BusinessType } from "@/features/inquiries/business-types";
import type { OnboardingFieldName } from "@/features/onboarding/types";

/** Draft mutation handlers: field updates, country/type cascades, service list edits. */
export function useOnboardingDraftActions({
  draft,
  setDraft,
  setFieldErrors,
}: {
  draft: OnboardingDraft;
  setDraft: Dispatch<SetStateAction<OnboardingDraft>>;
  setFieldErrors: Dispatch<
    SetStateAction<Partial<Record<OnboardingFieldName, string>>>
  >;
}) {
  function updateField<FieldName extends OnboardingFieldName>(
    field: FieldName,
    value: OnboardingDraft[FieldName],
  ) {
    setDraft((currentDraft) => ({
      ...currentDraft,
      [field]: value,
    }));

    setFieldErrors((currentErrors) => {
      const nextErrors = { ...currentErrors };
      delete nextErrors[field];
      return nextErrors;
    });
  }

  function handleCountryChange(countryCode: string) {
    setDraft((currentDraft) => ({
      ...currentDraft,
      countryCode,
      defaultCurrency: resolveOnboardingCurrencyChange({
        currentCurrency: currentDraft.defaultCurrency,
        previousCountryCode: currentDraft.countryCode,
        nextCountryCode: countryCode,
      }),
    }));

    clearFieldErrors("countryCode", "defaultCurrency");
  }

  function handleBusinessTypeChange(value: string) {
    const nextBusinessType = value as BusinessType;
    const previousRecommendation = getRecommendedStarterWorkflowForBusinessType(
      draft.businessType,
    );
    const nextRecommendation =
      getRecommendedStarterWorkflowForBusinessType(nextBusinessType);

    setDraft((currentDraft) => ({
      ...currentDraft,
      businessType: nextBusinessType,
      starterWorkflow:
        !currentDraft.starterWorkflow ||
        currentDraft.starterWorkflow === previousRecommendation
          ? nextRecommendation
          : currentDraft.starterWorkflow,
      services: resolveFirstServiceNameOnTypeChange({
        services: currentDraft.services,
        previousBusinessType: currentDraft.businessType,
        nextBusinessType,
      }),
    }));

    clearFieldErrors("businessType", "starterWorkflow", "services");
  }

  function handleServiceNameChange(index: number, name: string) {
    setDraft((currentDraft) => ({
      ...currentDraft,
      services: currentDraft.services.map((service, serviceIndex) =>
        serviceIndex === index ? { name } : service,
      ),
    }));

    clearFieldErrors("services");
  }

  function handleAddService() {
    setDraft((currentDraft) => ({
      ...currentDraft,
      services: [...currentDraft.services, { name: "" }],
    }));
  }

  function handleRemoveService(index: number) {
    setDraft((currentDraft) => ({
      ...currentDraft,
      services:
        currentDraft.services.length > 1
          ? currentDraft.services.filter((_, serviceIndex) => serviceIndex !== index)
          : currentDraft.services,
    }));
  }

  function clearFieldErrors(...fields: OnboardingFieldName[]) {
    setFieldErrors((currentErrors) => {
      const nextErrors = { ...currentErrors };

      for (const field of fields) {
        delete nextErrors[field];
      }

      return nextErrors;
    });
  }

  return {
    handleAddService,
    handleBusinessTypeChange,
    handleCountryChange,
    handleRemoveService,
    handleServiceNameChange,
    updateField,
  };
}
