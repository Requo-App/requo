"use client";

/** Project field renderers: text/date/select/boolean/multi-select inputs and label text. */

import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  getInquiryFormFieldInputName,
  type InquiryFormFieldDefinition,
} from "@/features/inquiries/form-config";
import { cn } from "@/lib/utils";
import {
  MultiSelectField,
  ProjectBooleanSelectInput,
  ProjectDateInput,
  ProjectSelectInput,
} from "./public-inquiry-form-project-inputs";

function getProjectFieldMaxLength(field: InquiryFormFieldDefinition) {
  if (field.kind === "system") {
    switch (field.key) {
      case "budgetText":
        return 120;
      case "details":
        return 4000;
      default:
        return undefined;
    }
  }

  switch (field.fieldType) {
    case "short_text":
      return 160;
    case "long_text":
      return 4000;
    default:
      return undefined;
  }
}

export function ProjectField({
  field,
  error,
  isPending,
}: {
  field: InquiryFormFieldDefinition;
  error?: string;
  isPending: boolean;
}) {
  const inputName = getInquiryFormFieldInputName(field);
  const inputId = `inquiry-${inputName}`;
  const labelId = `${inputId}-label`;
  const isMultiSelect =
    field.kind === "custom" && field.fieldType === "multi_select";
  const isWide =
    (field.kind === "system" && field.key === "details") ||
    (field.kind === "custom" &&
      (field.fieldType === "long_text" || field.fieldType === "multi_select"));

  return (
    <Field
      className={cn(isWide && "sm:col-span-2")}
      data-invalid={Boolean(error) || undefined}
    >
      {isMultiSelect ? (
        // A multi-select is a group of checkboxes, not a single input, so
        // the label references the group instead of a control.
        <FieldLabel id={labelId}>
          <FieldLabelText label={field.label} required={field.required} />
        </FieldLabel>
      ) : (
        <FieldLabel htmlFor={inputId}>
          <FieldLabelText label={field.label} required={field.required} />
        </FieldLabel>
      )}
      <FieldContent>
        {renderProjectInput({
          hasError: Boolean(error),
          field,
          inputId,
          inputName,
          isPending,
          labelId,
        })}
        <FieldError errors={error ? [{ message: error }] : undefined} />
      </FieldContent>
    </Field>
  );
}

function renderProjectInput({
  hasError,
  field,
  inputId,
  inputName,
  isPending,
  labelId,
}: {
  hasError: boolean;
  field: InquiryFormFieldDefinition;
  inputId: string;
  inputName: string;
  isPending: boolean;
  labelId: string;
}) {
  if (field.kind === "system") {
    if (field.key === "requestedDeadline") {
      return (
        <ProjectDateInput
          disabled={isPending}
          id={inputId}
          name={inputName}
          required={field.required}
        />
      );
    }

    if (field.key === "details") {
      return (
        <Textarea
          disabled={isPending}
          id={inputId}
          maxLength={4000}
          minLength={10}
          name={inputName}
          placeholder={field.placeholder}
          required={field.required}
          rows={7}
        />
      );
    }

    if (field.key === "budgetText") {
      return (
        <Input
          disabled={isPending}
          id={inputId}
          inputMode="numeric"
          min={0}
          name={inputName}
          placeholder={field.placeholder}
          required={field.required}
          step={1}
          type="number"
        />
      );
    }

    return (
      <Input
        disabled={isPending}
        id={inputId}
        maxLength={getProjectFieldMaxLength(field)}
        name={inputName}
        placeholder={field.placeholder}
        required={field.required}
      />
    );
  }

  switch (field.fieldType) {
    case "long_text":
      return (
        <Textarea
          disabled={isPending}
          id={inputId}
          maxLength={4000}
          name={inputName}
          placeholder={field.placeholder}
          required={field.required}
          rows={5}
        />
      );
    case "select":
      return (
        <ProjectSelectInput
          ariaInvalid={hasError}
          disabled={isPending}
          id={inputId}
          name={inputName}
          options={field.options ?? []}
          placeholder={field.placeholder ?? "Select an option"}
          required={field.required}
        />
      );
    case "multi_select":
      return (
        <MultiSelectField
          disabled={isPending}
          inputId={inputId}
          inputName={inputName}
          labelId={labelId}
          options={field.options ?? []}
        />
      );
    case "number":
      return (
        <Input
          disabled={isPending}
          id={inputId}
          inputMode="decimal"
          name={inputName}
          placeholder={field.placeholder}
          required={field.required}
          step="any"
          type="number"
        />
      );
    case "date":
      return (
        <ProjectDateInput
          disabled={isPending}
          id={inputId}
          name={inputName}
          required={field.required}
        />
      );
    case "boolean":
      return (
        <ProjectBooleanSelectInput
          ariaInvalid={hasError}
          disabled={isPending}
          id={inputId}
          name={inputName}
          placeholder={field.placeholder ?? "Choose an option"}
          required={field.required}
        />
      );
    case "short_text":
    default:
      return (
        <Input
          disabled={isPending}
          id={inputId}
          maxLength={160}
          name={inputName}
          placeholder={field.placeholder}
          required={field.required}
        />
      );
  }
}

export function FieldLabelText({
  label,
  required,
}: {
  label: string;
  required: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <span>{label}</span>
      {!required ? (
        <span className="text-xs font-medium text-muted-foreground">Optional</span>
      ) : null}
    </span>
  );
}

