"use client";

import type { Dispatch, SetStateAction } from "react";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { GeneralSettingsSection } from "@/features/settings/components/business-settings-form/section";
import type { BusinessQuoteSettingsActionState } from "@/features/settings/types";

/** Quote defaults section: validity period, default notes and terms. */
export function BusinessQuoteSettingsDefaultsSection({
  isPending,
  fieldErrors,
  defaultQuoteValidityDays,
  setDefaultQuoteValidityDays,
  defaultQuoteNotes,
  setDefaultQuoteNotes,
  defaultQuoteTerms,
  setDefaultQuoteTerms,
}: {
  isPending: boolean;
  fieldErrors: BusinessQuoteSettingsActionState["fieldErrors"];
  defaultQuoteValidityDays: string;
  setDefaultQuoteValidityDays: Dispatch<SetStateAction<string>>;
  defaultQuoteNotes: string;
  setDefaultQuoteNotes: Dispatch<SetStateAction<string>>;
  defaultQuoteTerms: string;
  setDefaultQuoteTerms: Dispatch<SetStateAction<string>>;
}) {
  return (
        <GeneralSettingsSection
          title="Quote defaults"
          description="These defaults apply to new quotes only. Existing quotes keep their stored values."
        >
          <div className="flex flex-col gap-5">
            <Field
              data-invalid={
                Boolean(fieldErrors?.defaultQuoteValidityDays) || undefined
              }
            >
              <FieldLabel htmlFor="quote-settings-validity-days">
                Default validity period
              </FieldLabel>
              <FieldContent>
                <div className="flex items-center gap-3">
                  <Input
                    className="w-24"
                    disabled={isPending}
                    id="quote-settings-validity-days"
                    inputMode="numeric"
                    max="365"
                    min="1"
                    name="defaultQuoteValidityDays"
                    onChange={(event) =>
                      setDefaultQuoteValidityDays(event.currentTarget.value)
                    }
                    required
                    step="1"
                    type="number"
                    value={defaultQuoteValidityDays}
                  />
                  <span className="text-sm text-muted-foreground">days</span>
                </div>
                <FieldDescription>
                  How long new quotes stay valid before expiring (1–365 days).
                </FieldDescription>
                <FieldError
                  errors={
                    fieldErrors?.defaultQuoteValidityDays?.[0]
                      ? [
                          {
                            message:
                              fieldErrors.defaultQuoteValidityDays[0],
                          },
                        ]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>

            <Field
              data-invalid={
                Boolean(fieldErrors?.defaultQuoteNotes) || undefined
              }
            >
              <FieldLabel htmlFor="quote-settings-default-notes">
                Default quote notes
              </FieldLabel>
              <FieldContent>
                <Textarea
                  disabled={isPending}
                  id="quote-settings-default-notes"
                  maxLength={1600}
                  name="defaultQuoteNotes"
                  onChange={(event) =>
                    setDefaultQuoteNotes(event.currentTarget.value)
                  }
                  placeholder="e.g., Delivery timeline, scope assumptions, or next steps..."
                  rows={6}
                  value={defaultQuoteNotes}
                />
                <FieldDescription>
                  Automatically added to the notes section of every new quote.
                  Customers see this on the public quote page.
                </FieldDescription>
                <FieldError
                  errors={
                    fieldErrors?.defaultQuoteNotes?.[0]
                      ? [{ message: fieldErrors.defaultQuoteNotes[0] }]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>

            <Field
              data-invalid={
                Boolean(fieldErrors?.defaultQuoteTerms) || undefined
              }
            >
              <FieldLabel htmlFor="quote-settings-default-terms">
                Default terms &amp; conditions
              </FieldLabel>
              <FieldContent>
                <Textarea
                  disabled={isPending}
                  id="quote-settings-default-terms"
                  maxLength={4000}
                  name="defaultQuoteTerms"
                  onChange={(event) =>
                    setDefaultQuoteTerms(event.currentTarget.value)
                  }
                  placeholder="e.g., Payment due within 30 days. 50% deposit required to begin work. Cancellation policy applies."
                  rows={6}
                  value={defaultQuoteTerms}
                />
                <FieldDescription>
                  Automatically included in the terms section of every new
                  quote. Displayed below line items on the public quote page.
                </FieldDescription>
                <FieldError
                  errors={
                    fieldErrors?.defaultQuoteTerms?.[0]
                      ? [{ message: fieldErrors.defaultQuoteTerms[0] }]
                      : undefined
                  }
                />
              </FieldContent>
            </Field>
          </div>
        </GeneralSettingsSection>
  );
}
