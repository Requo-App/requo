/**
 * Service form dialogs: add-field picker and options editor.
 *
 * Extracted from `service-form.tsx`, which remains the entry component.
 */
"use client";

import {
  AlignLeft,
  Calendar,
  ChevronDown,
  Hash,
  ListChecks,
  Plus,
  ToggleLeft,
  Trash2,
  Type,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  type InquiryFormCustomFieldDefinition,
  type InquiryCustomFieldType,
  type InquiryFieldOption,
} from "@/features/inquiries/form-config";

import { normalizeOptionValue } from "./service-form-utils";

const addFieldTypeOptions: Array<{
  type: InquiryCustomFieldType;
  label: string;
  description: string;
  icon: typeof Type;
}> = [
  { type: "short_text", label: "Short text", description: "Single-line text input", icon: Type },
  { type: "long_text", label: "Long text", description: "Multi-line text area", icon: AlignLeft },
  { type: "select", label: "Select", description: "Dropdown with options", icon: ChevronDown },
  { type: "multi_select", label: "Multi-select", description: "Checkboxes with options", icon: ListChecks },
  { type: "number", label: "Number", description: "Numeric input", icon: Hash },
  { type: "date", label: "Date", description: "Date picker", icon: Calendar },
  { type: "boolean", label: "Yes / No", description: "Binary choice", icon: ToggleLeft },
];

export function AddFieldDialog({
  disabled,
  onOpenChange,
  onSelectType,
  open,
}: {
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectType: (fieldType: InquiryCustomFieldType) => void;
  open: boolean;
}) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add a field</DialogTitle>
          <DialogDescription>
            Choose a field type to add to your inquiry form.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-3 sm:grid-cols-2">
          {addFieldTypeOptions.map(({ type, label, description, icon: Icon }) => (
            <button
              data-padding="none"
              className="soft-panel flex items-start gap-3 rounded-xl px-4 py-3 text-left transition-colors hover:bg-muted/60"
              disabled={disabled}
              key={type}
              onClick={() => onSelectType(type)}
              type="button"
            >
              <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium text-foreground">{label}</p>
                <p className="text-xs text-muted-foreground">{description}</p>
              </div>
            </button>
          ))}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

export function OptionsEditDialog({
  field,
  isPending,
  maxOptions,
  onAddOption,
  onOpenChange,
  onRemoveOption,
  onUpdateOption,
  open,
}: {
  field: InquiryFormCustomFieldDefinition | null;
  isPending: boolean;
  maxOptions: number;
  onAddOption: (fieldId: string) => void;
  onOpenChange: (open: boolean) => void;
  onRemoveOption: (fieldId: string, optionId: string) => void;
  onUpdateOption: (
    fieldId: string,
    optionId: string,
    patch: Partial<InquiryFieldOption>,
  ) => void;
  open: boolean;
}) {
  if (!field) {
    return null;
  }

  const fieldId = field.id;
  const optionCount = field.options?.length ?? 0;

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit options</DialogTitle>
          <DialogDescription>
            Manage the choices for &ldquo;{field.label || "this field"}&rdquo;.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3 overflow-y-auto">
          {(field.options ?? []).map((option) => (
            <div className="flex items-center gap-2" key={option.id}>
              <Input
                disabled={isPending}
                maxLength={80}
                onChange={(event) =>
                  onUpdateOption(fieldId, option.id, {
                    label: event.currentTarget.value,
                    value: normalizeOptionValue(event.currentTarget.value),
                  })
                }
                placeholder="Option label"
                value={option.label}
              />
              <Button
                disabled={isPending || optionCount === 1}
                onClick={() => onRemoveOption(fieldId, option.id)}
                size="icon"
                type="button"
                variant="ghost"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              {optionCount}/{maxOptions} options
            </p>
            <Button
              disabled={isPending || optionCount >= maxOptions}
              onClick={() => onAddOption(fieldId)}
              size="sm"
              type="button"
              variant="outline"
            >
              <Plus data-icon="inline-start" />
              Add option
            </Button>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)} type="button">
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
