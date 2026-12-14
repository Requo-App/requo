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
import type { QuoteLibraryActionState } from "@/features/quotes/types";

/** Template-kind fields for the quote library entry form (title, validity, default notes/terms). */

export function QuoteLibraryTemplateFields({
  idPrefix,
  isPending,
  state,
  templateTitle,
  onTemplateTitleChange,
  templateValidityDays,
  onTemplateValidityDaysChange,
  templateNotes,
  onTemplateNotesChange,
  templateTerms,
  onTemplateTermsChange,
}: {
  idPrefix: string;
  isPending: boolean;
  state: QuoteLibraryActionState;
  templateTitle: string;
  onTemplateTitleChange: Dispatch<SetStateAction<string>>;
  templateValidityDays: string;
  onTemplateValidityDaysChange: Dispatch<SetStateAction<string>>;
  templateNotes: string;
  onTemplateNotesChange: Dispatch<SetStateAction<string>>;
  templateTerms: string;
  onTemplateTermsChange: Dispatch<SetStateAction<string>>;
}) {
  return (
    <div className="grid gap-5">
          <Field data-invalid={Boolean(state.fieldErrors?.title) || undefined}>
            <FieldLabel htmlFor={`${idPrefix}-title`}>Quote title</FieldLabel>
            <FieldContent>
              <Input
                id={`${idPrefix}-title`}
                maxLength={200}
                name="title"
                value={templateTitle}
                onChange={(event) => onTemplateTitleChange(event.currentTarget.value)}
                placeholder="Website design proposal"
                required
                aria-invalid={Boolean(state.fieldErrors?.title) || undefined}
                disabled={isPending}
              />
              <FieldError
                errors={
                  state.fieldErrors?.title?.[0]
                    ? [{ message: state.fieldErrors.title[0] }]
                    : undefined
                }
              />
            </FieldContent>
          </Field>

          <Field data-invalid={Boolean(state.fieldErrors?.validityDays) || undefined}>
            <FieldLabel htmlFor={`${idPrefix}-validity-days`}>Validity period (days)</FieldLabel>
            <FieldContent>
              <Input
                id={`${idPrefix}-validity-days`}
                inputMode="numeric"
                max="365"
                min="1"
                name="validityDays"
                required
                step="1"
                type="number"
                value={templateValidityDays}
                onChange={(event) => onTemplateValidityDaysChange(event.currentTarget.value)}
                placeholder="14"
                aria-invalid={Boolean(state.fieldErrors?.validityDays) || undefined}
                disabled={isPending}
              />
              <FieldError
                errors={
                  state.fieldErrors?.validityDays?.[0]
                    ? [{ message: state.fieldErrors.validityDays[0] }]
                    : undefined
                }
              />
            </FieldContent>
          </Field>

          <Field data-invalid={Boolean(state.fieldErrors?.notes) || undefined}>
            <FieldLabel htmlFor={`${idPrefix}-notes`}>Default notes</FieldLabel>
            <FieldContent>
              <Textarea
                id={`${idPrefix}-notes`}
                maxLength={4000}
                name="notes"
                rows={3}
                value={templateNotes}
                onChange={(event) => onTemplateNotesChange(event.currentTarget.value)}
                placeholder="Additional context or instructions for the customer."
                disabled={isPending}
              />
              <FieldDescription>
                Leave blank to use your business default notes when this template is applied.
              </FieldDescription>
              <FieldError
                errors={
                  state.fieldErrors?.notes?.[0]
                    ? [{ message: state.fieldErrors.notes[0] }]
                    : undefined
                }
              />
            </FieldContent>
          </Field>

          <Field data-invalid={Boolean(state.fieldErrors?.terms) || undefined}>
            <FieldLabel htmlFor={`${idPrefix}-terms`}>Default terms</FieldLabel>
            <FieldContent>
              <Textarea
                id={`${idPrefix}-terms`}
                maxLength={4000}
                name="terms"
                rows={3}
                value={templateTerms}
                onChange={(event) => onTemplateTermsChange(event.currentTarget.value)}
                placeholder="Payment terms, warranty, cancellation policy."
                disabled={isPending}
              />
              <FieldDescription>
                Leave blank to use your business default terms when this template is applied.
              </FieldDescription>
              <FieldError
                errors={
                  state.fieldErrors?.terms?.[0]
                    ? [{ message: state.fieldErrors.terms[0] }]
                    : undefined
                }
              />
            </FieldContent>
          </Field>
    </div>
  );
}
