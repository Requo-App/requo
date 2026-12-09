"use client";

/** Project field renderers: text/date/select/boolean/multi-select inputs and label text. */

import {
  useMemo,
  useState,
} from "react";

import { DatePicker } from "@/components/ui/date-picker";
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { Textarea } from "@/components/ui/textarea";
import {
  getInquiryFormFieldInputName,
  type InquiryFormFieldDefinition,
} from "@/features/inquiries/form-config";
import { cn } from "@/lib/utils";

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

function ProjectDateInput({
  disabled,
  id,
  name,
  required,
}: {
  disabled: boolean;
  id: string;
  name: string;
  required: boolean;
}) {
  const [value, setValue] = useState("");

  return (
    <DatePicker
      disabled={disabled}
      id={id}
      name={name}
      onChange={setValue}
      required={required}
      value={value}
    />
  );
}

function ProjectSelectInput({
  ariaInvalid,
  disabled,
  id,
  name,
  options,
  placeholder,
  required,
}: {
  ariaInvalid: boolean;
  disabled: boolean;
  id: string;
  name: string;
  options: Array<{ id: string; label: string; value: string }>;
  placeholder: string;
  required: boolean;
}) {
  const [value, setValue] = useState<string | undefined>(undefined);
  const comboboxOptions = useMemo(
    () => [
      {
        label: placeholder,
        searchText: placeholder,
        value: "",
      },
      ...options.map((option) => ({
        label: option.label,
        searchText: `${option.label} ${option.value}`,
        value: option.value,
      })),
    ],
    [options, placeholder],
  );

  return (
    <>
      <input
        aria-hidden="true"
        name={name}
        required={required}
        tabIndex={-1}
        type="text"
        value={value ?? ""}
        readOnly
        className="absolute left-[-10000px] top-auto h-px w-px overflow-hidden"
      />
      <Combobox
        aria-invalid={ariaInvalid || undefined}
        disabled={disabled}
        id={id}
        onValueChange={(nextValue) => setValue(nextValue || undefined)}
        options={comboboxOptions}
        placeholder={placeholder}
        renderValue={(option) =>
          option.value ? (
            <span className="truncate">{option.label}</span>
          ) : (
            <span className="truncate text-muted-foreground">{placeholder}</span>
          )
        }
        searchPlaceholder="Search option"
        value={value ?? ""}
      />
    </>
  );
}

function ProjectBooleanSelectInput({
  ariaInvalid,
  disabled,
  id,
  name,
  placeholder,
  required,
}: {
  ariaInvalid: boolean;
  disabled: boolean;
  id: string;
  name: string;
  placeholder: string;
  required: boolean;
}) {
  const [value, setValue] = useState<string | undefined>(undefined);
  const comboboxOptions = useMemo(
    () => [
      {
        label: placeholder,
        searchText: placeholder,
        value: "",
      },
      { label: "Yes", searchText: "Yes true", value: "true" },
      { label: "No", searchText: "No false", value: "false" },
    ],
    [placeholder],
  );

  return (
    <>
      <input
        aria-hidden="true"
        name={name}
        required={required}
        tabIndex={-1}
        type="text"
        value={value ?? ""}
        readOnly
        className="absolute left-[-10000px] top-auto h-px w-px overflow-hidden"
      />
      <Combobox
        aria-invalid={ariaInvalid || undefined}
        disabled={disabled}
        id={id}
        onValueChange={(nextValue) => setValue(nextValue || undefined)}
        options={comboboxOptions}
        placeholder={placeholder}
        renderValue={(option) =>
          option.value ? (
            <span className="truncate">{option.label}</span>
          ) : (
            <span className="truncate text-muted-foreground">{placeholder}</span>
          )
        }
        searchPlaceholder="Search option"
        value={value ?? ""}
      />
    </>
  );
}

function MultiSelectField({
  disabled,
  inputId,
  inputName,
  options,
  labelId,
}: {
  disabled: boolean;
  inputId: string;
  inputName: string;
  labelId: string;
  options: Array<{ id: string; label: string; value: string }>;
}) {
  const [checked, setChecked] = useState<Set<string>>(new Set());

  return (
    <div
      aria-labelledby={labelId}
      className="grid gap-2 sm:grid-cols-2"
      id={inputId}
      role="group"
    >
      {options.map((option) => {
        const optionId = `${inputId}-${option.id}`;
        const isChecked = checked.has(option.value);

        return (
          <label
            data-padding="none"
            key={option.id}
            className="soft-panel flex cursor-pointer items-center gap-3 px-3 py-3 shadow-none"
            htmlFor={optionId}
          >
            {isChecked ? (
              <input type="hidden" name={inputName} value={option.value} />
            ) : null}
            <Checkbox
              checked={isChecked}
              disabled={disabled}
              id={optionId}
              onCheckedChange={(state) => {
                setChecked((prev) => {
                  const next = new Set(prev);
                  if (state === true) {
                    next.add(option.value);
                  } else {
                    next.delete(option.value);
                  }
                  return next;
                });
              }}
            />
            <span className="text-sm text-foreground">{option.label}</span>
          </label>
        );
      })}
    </div>
  );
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

