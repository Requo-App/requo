"use client";

import { CountryCombobox } from "@/components/shared/country-combobox";
import { Combobox } from "@/components/ui/combobox";
import {
  Field,
  FieldContent,
  FieldLabel,
} from "@/components/ui/field";
import { businessCurrencyOptions } from "@/features/businesses/locale";
import { businessTypeOptions } from "@/features/inquiries/business-types";
import type { OnboardingDraft } from "@/features/onboarding/helpers";
import {
  customerContactChannelOptions,
} from "@/features/onboarding/schemas";
import type { OnboardingFieldName } from "@/features/onboarding/types";

import { onboardingComboboxButtonClassName } from "./types";

/** Business type, contact channel, country, and currency fields. */
export function BusinessStepLocaleFields({
  draft,
  fieldErrors,
  isPending,
  handleBusinessTypeChange,
  handleCountryChange,
  updateField,
}: {
  draft: OnboardingDraft;
  fieldErrors: Partial<Record<OnboardingFieldName, string>>;
  isPending: boolean;
  handleBusinessTypeChange: (value: string) => void;
  handleCountryChange: (countryCode: string) => void;
  updateField: <FieldName extends OnboardingFieldName>(
    field: FieldName,
    value: OnboardingDraft[FieldName],
  ) => void;
}) {
  return (
    <>
        <Field
          data-invalid={Boolean(fieldErrors.businessType) || undefined}
        >
          <FieldLabel htmlFor="onboarding-business-type">
            Business type
          </FieldLabel>
          <FieldContent>
            <Combobox
              aria-invalid={
                Boolean(fieldErrors.businessType) || undefined
              }
              buttonClassName={onboardingComboboxButtonClassName}
              disabled={isPending}
              id="onboarding-business-type"
              onValueChange={handleBusinessTypeChange}
              options={businessTypeOptions}
              placeholder="Choose a type"
              searchPlaceholder="Search types"
              searchable
              value={draft.businessType}
            />
          </FieldContent>
        </Field>

        <Field
          data-invalid={Boolean(fieldErrors.customerContactChannel) || undefined}
        >
          <FieldLabel htmlFor="onboarding-customer-contact">
            Customer contact channel
          </FieldLabel>
          <FieldContent>
            <Combobox
              aria-invalid={
                Boolean(fieldErrors.customerContactChannel) || undefined
              }
              buttonClassName={onboardingComboboxButtonClassName}
              disabled={isPending}
              id="onboarding-customer-contact"
              onValueChange={(value) =>
                updateField("customerContactChannel", value)
              }
              options={customerContactChannelOptions}
              placeholder="Choose a channel"
              value={draft.customerContactChannel}
            />
          </FieldContent>
        </Field>

        <div className="grid gap-6 md:grid-cols-2">
          <Field
            data-invalid={Boolean(fieldErrors.countryCode) || undefined}
          >
            <FieldLabel htmlFor="onboarding-country-code">
              Country
            </FieldLabel>
            <FieldContent>
              <CountryCombobox
                aria-invalid={
                  Boolean(fieldErrors.countryCode) || undefined
                }
                buttonClassName={onboardingComboboxButtonClassName}
                disabled={isPending}
                id="onboarding-country-code"
                onValueChange={handleCountryChange}
                placeholder="Choose your country"
                searchPlaceholder="Search country"
                showFlags={false}
                value={draft.countryCode}
              />
            </FieldContent>
          </Field>

          <Field
            data-invalid={
              Boolean(fieldErrors.defaultCurrency) || undefined
            }
          >
            <FieldLabel htmlFor="onboarding-default-currency">
              Currency
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-invalid={
                  Boolean(fieldErrors.defaultCurrency) || undefined
                }
                buttonClassName={onboardingComboboxButtonClassName}
                disabled={isPending}
                id="onboarding-default-currency"
                onValueChange={(value) =>
                  updateField("defaultCurrency", value)
                }
                options={businessCurrencyOptions.map((option) => ({
                  value: option.code,
                  label: option.label,
                  searchText: `${option.code} ${option.name}`,
                }))}
                placeholder="Choose a currency"
                searchPlaceholder="Search currency"
                searchable
                value={draft.defaultCurrency}
              />
            </FieldContent>
          </Field>
        </div>
    </>
  );
}
