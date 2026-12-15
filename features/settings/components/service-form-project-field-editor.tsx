/** Project-field editor controls by field kind, plus the option summary button. */
/**
 * Project-field card for the service form: sortable field shell, editor controls by field kind, and option summary.
 *
 * Extracted from `service-form-cards.tsx`.
 */
"use client";

import {
  ListChecks,
} from "lucide-react";

import { Combobox } from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  type InquiryFormCustomFieldDefinition,
  type InquiryFormFieldDefinition,
} from "@/features/inquiries/form-config";

export function ProjectFieldEditorControl({
  field,
  inputId,
  isPending,
  onEditOptions,
  onUpdate,
}: {
  field: InquiryFormFieldDefinition;
  inputId: string;
  isPending: boolean;
  onEditOptions: () => void;
  onUpdate: (patch: Partial<InquiryFormFieldDefinition>) => void;
}) {
  const disabled = isPending || (field.kind === "system" && !field.enabled);
  const placeholder = field.placeholder ?? "";

  if (field.kind === "system") {
    if (field.key === "requestedDeadline") {
      return (
        <DatePicker
          disabled={disabled}
          id={inputId}
          onChange={() => undefined}
          value=""
        />
      );
    }

    if (field.key === "details") {
      return (
        <Textarea
          className="text-muted-foreground"
          disabled={disabled}
          id={inputId}
          maxLength={160}
          onChange={(event) =>
            onUpdate({ placeholder: event.currentTarget.value })
          }
          placeholder={field.label}
          rows={7}
          value={placeholder}
        />
      );
    }

    return (
      <Input
        className="text-muted-foreground"
        disabled={disabled}
        id={inputId}
        maxLength={160}
        onChange={(event) =>
          onUpdate({ placeholder: event.currentTarget.value })
        }
        placeholder={field.label}
        value={placeholder}
      />
    );
  }

  switch (field.fieldType) {
    case "long_text":
      return (
        <Textarea
          className="text-muted-foreground"
          disabled={disabled}
          id={inputId}
          maxLength={160}
          onChange={(event) =>
            onUpdate({ placeholder: event.currentTarget.value })
          }
          placeholder={field.label}
          rows={5}
          value={placeholder}
        />
      );
    case "select":
      return (
        <div className="flex flex-col gap-2">
          <Combobox
            disabled={disabled}
            id={inputId}
            onValueChange={() => undefined}
            options={(field.options ?? []).map((option) => ({
              label: option.label || "Untitled option",
              searchText: `${option.label} ${option.value}`,
              value: option.value || option.id,
            }))}
            placeholder={field.placeholder ?? "Select an option"}
            value=""
          />
          <OptionSummaryButton
            disabled={isPending}
            field={field}
            onClick={onEditOptions}
          />
        </div>
      );
    case "multi_select":
      return (
        <div className="flex flex-col gap-2">
          <div className="grid gap-2 sm:grid-cols-2">
            {(field.options ?? []).map((option) => {
              const optionId = `${inputId}-${option.id}`;

              return (
                <label
                  data-padding="none"
                  className="soft-panel flex items-center gap-3 px-3 py-3 shadow-none"
                  htmlFor={optionId}
                  key={option.id}
                >
                  <input
                    className="size-4 rounded border border-[var(--control-border)]"
                    disabled={disabled}
                    id={optionId}
                    onClick={(event) => event.preventDefault()}
                    type="checkbox"
                    value={option.value}
                  />
                  <span className="text-sm text-foreground">
                    {option.label || "Untitled option"}
                  </span>
                </label>
              );
            })}
          </div>
          <OptionSummaryButton
            disabled={isPending}
            field={field}
            onClick={onEditOptions}
          />
        </div>
      );
    case "number":
      return (
        <Input
          className="text-muted-foreground"
          disabled={disabled}
          id={inputId}
          inputMode="decimal"
          maxLength={160}
          onChange={(event) =>
            onUpdate({ placeholder: event.currentTarget.value })
          }
          placeholder={field.label}
          value={placeholder}
        />
      );
    case "date":
      return (
        <DatePicker
          disabled={disabled}
          id={inputId}
          onChange={() => undefined}
          value=""
        />
      );
    case "boolean":
      return (
        <Combobox
          disabled={disabled}
          id={inputId}
          onValueChange={() => undefined}
          options={[
            { label: "Yes", searchText: "Yes true", value: "true" },
            { label: "No", searchText: "No false", value: "false" },
          ]}
          placeholder={field.placeholder ?? "Choose an option"}
          value=""
        />
      );
    case "short_text":
    default:
      return (
        <Input
          className="text-muted-foreground"
          disabled={disabled}
          id={inputId}
          maxLength={160}
          onChange={(event) =>
            onUpdate({ placeholder: event.currentTarget.value })
          }
          placeholder={field.label}
          value={placeholder}
        />
      );
  }
}

export function OptionSummaryButton({
  disabled,
  field,
  onClick,
}: {
  disabled: boolean;
  field: InquiryFormCustomFieldDefinition;
  onClick: () => void;
}) {
  const optionCount = field.options?.length ?? 0;

  return (
    <button
      className="flex items-center gap-1.5 self-start rounded-md px-1 py-0.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <ListChecks className="size-3" />
      {optionCount} {optionCount === 1 ? "option" : "options"}
    </button>
  );
}

