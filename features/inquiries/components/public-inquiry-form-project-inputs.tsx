/** Project field input renderers: date, select, boolean select, multi-select checkboxes. */
"use client";

/** Project field renderers: text/date/select/boolean/multi-select inputs and label text. */

import {
  useMemo,
  useState,
} from "react";

import { DatePicker } from "@/components/ui/date-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";

export function ProjectDateInput({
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

export function ProjectSelectInput({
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

export function ProjectBooleanSelectInput({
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

export function MultiSelectField({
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

