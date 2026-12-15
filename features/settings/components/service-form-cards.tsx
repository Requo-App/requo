/**
 * Field card subcomponents for the service form: contact fields, project fields, editor controls, attachment section, card menus.
 *
 * Extracted from `service-form.tsx`, which remains the entry component.
 */
"use client";

import {
  MoreHorizontal,
} from "lucide-react";

import { FormSection } from "@/components/shared/form-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Field,
  FieldContent,
  FieldGroup,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  inquiryCustomFieldTypeMeta,
  type InquiryContactFieldConfig,
  type InquiryContactFieldKey,
  type InquiryCustomFieldType,
  type InquiryFormFieldDefinition,
  type InquiryFormSystemFieldDefinition,
} from "@/features/inquiries/form-config";

import { contactMethodOptions, getFieldId, getFieldTypeLabel, getSystemFieldTitle } from "./service-form-utils";

export function ContactFieldCard({
  contactKey,
  field,
  isPending,
  onUpdate,
}: {
  contactKey: InquiryContactFieldKey;
  field: InquiryContactFieldConfig;
  isPending: boolean;
  onUpdate: (
    contactKey: InquiryContactFieldKey,
    patch: Partial<InquiryContactFieldConfig>,
  ) => void;
}) {
  const fieldId =
    contactKey === "customerName"
      ? "inquiry-customerName"
      : contactKey === "email"
        ? "inquiry-customerEmail"
        : "inquiry-contactMethod";

  return (
    <Field>
      <FieldTitle className="w-full min-w-0 justify-between gap-2">
        <span
          className="min-w-0 flex-1 truncate text-sm font-medium text-foreground"
        >
          {field.label}
        </span>
        <Badge className="shrink-0" variant={field.required ? "secondary" : "outline"}>
          {field.required ? "Required" : "Optional"}
        </Badge>
      </FieldTitle>
      <FieldContent>
        {contactKey === "preferredContact" ? (
          <Combobox
            disabled={isPending}
            id={fieldId}
            onValueChange={() => undefined}
            options={contactMethodOptions}
            placeholder={field.placeholder ?? "Choose how to reach you"}
            value=""
          />
        ) : contactKey === "email" ? (
          <Input
            autoComplete="email"
            className="text-muted-foreground"
            disabled={isPending}
            id={fieldId}
            maxLength={320}
            onChange={(event) =>
              onUpdate(contactKey, { placeholder: event.currentTarget.value })
            }
            placeholder="you@example.com"
            type="email"
            value={field.placeholder ?? ""}
          />
        ) : (
          <Input
            autoComplete="name"
            className="text-muted-foreground"
            disabled={isPending}
            id={fieldId}
            maxLength={120}
            minLength={2}
            onChange={(event) =>
              onUpdate(contactKey, { placeholder: event.currentTarget.value })
            }
            placeholder="e.g. Alicia Cruz"
            value={field.placeholder ?? ""}
          />
        )}
      </FieldContent>
      <p className="text-xs leading-5 text-muted-foreground">
        Used by Requo for customer contact details. This label cannot be changed.
      </p>
    </Field>
  );
}

export function AttachmentFieldSection({
  field,
  helpText,
  isPending,
  onUpdate,
}: {
  field: InquiryFormSystemFieldDefinition;
  helpText: string;
  isPending: boolean;
  onUpdate: (fieldId: string, patch: Partial<InquiryFormFieldDefinition>) => void;
}) {
  const fieldId = getFieldId(field);
  const title = field.label || getSystemFieldTitle(field);
  const isHidden = !field.enabled;

  return (
    <FormSection title={title}>
      <FieldGroup>
        <Field data-disabled={isHidden || undefined}>
          <FieldTitle className="w-full min-w-0 justify-between gap-2">
            <input
              aria-label={`${title} label`}
              className="h-auto min-w-0 flex-1 bg-transparent px-0 py-0 text-sm font-medium text-foreground outline-none"
              disabled={isPending}
              maxLength={80}
              onBlur={(event) => {
                const trimmed = event.currentTarget.value.trim();

                if (!trimmed) {
                  onUpdate(fieldId, { label: title });
                  return;
                }

                if (trimmed !== field.label) {
                  onUpdate(fieldId, { label: trimmed });
                }
              }}
              onChange={(event) =>
                onUpdate(fieldId, { label: event.currentTarget.value })
              }
              value={field.label}
            />
            <span className="ml-auto flex shrink-0 items-center gap-1">
              <Badge variant="outline">{isHidden ? "Hidden" : "Optional"}</Badge>
              <FieldCardMenu
                deleteDisabled
                hasSelectableOptions={false}
                moveDownDisabled
                moveUpDisabled
                optionCount={0}
                requiredChecked={false}
                requiredDisabled
                showChecked={field.enabled}
                showDisabled={isPending}
                title={title}
                typeDisabled
                typeLabel={getFieldTypeLabel(field)}
                onShowChange={(enabled) =>
                  onUpdate(fieldId, { enabled, required: false })
                }
              />
            </span>
          </FieldTitle>
          <FieldContent>
            <Input disabled={isPending || isHidden} id="inquiry-attachment-preview" type="file" />
            <p className="text-xs leading-5 text-muted-foreground">
              {helpText}
            </p>
          </FieldContent>
        </Field>
      </FieldGroup>
    </FormSection>
  );
}

export function FieldCardMenu({
  deleteDisabled = false,
  hasSelectableOptions = false,
  moveDownDisabled = false,
  moveUpDisabled = false,
  onDelete,
  onEditOptions,
  onMoveDown,
  onMoveUp,
  onRequiredChange,
  onShowChange,
  onTypeChange,
  optionCount = 0,
  requiredChecked,
  requiredDisabled,
  showChecked,
  showDisabled,
  title,
  typeDisabled,
  typeLabel,
  typeValue,
}: {
  deleteDisabled?: boolean;
  hasSelectableOptions?: boolean;
  moveDownDisabled?: boolean;
  moveUpDisabled?: boolean;
  onDelete?: () => void;
  onEditOptions?: () => void;
  onMoveDown?: () => void;
  onMoveUp?: () => void;
  onRequiredChange?: (checked: boolean) => void;
  onShowChange?: (checked: boolean) => void;
  onTypeChange?: (fieldType: InquiryCustomFieldType) => void;
  optionCount?: number;
  requiredChecked: boolean;
  requiredDisabled: boolean;
  showChecked: boolean;
  showDisabled: boolean;
  title: string;
  typeDisabled: boolean;
  typeLabel: string;
  typeValue?: InquiryCustomFieldType;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={`${title} field actions`}
          className="size-7 rounded-full"
          size="icon"
          type="button"
          variant="ghost"
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-xl">
        <p className="px-2 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {title}
        </p>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem
          checked={showChecked}
          disabled={showDisabled}
          onCheckedChange={(checked) => {
            if (typeof checked !== "boolean") {
              return;
            }

            onShowChange?.(checked);
          }}
        >
          Show
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={requiredChecked}
          disabled={requiredDisabled}
          onCheckedChange={(checked) => {
            if (typeof checked !== "boolean") {
              return;
            }

            onRequiredChange?.(checked);
          }}
        >
          Required
        </DropdownMenuCheckboxItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger disabled={typeDisabled}>
            <span>Type</span>
            <span className="ml-auto text-xs text-muted-foreground">{typeLabel}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-44 rounded-xl">
            <DropdownMenuRadioGroup
              onValueChange={(value) =>
                onTypeChange?.(value as InquiryCustomFieldType)
              }
              value={typeValue ?? ""}
            >
              {Object.entries(inquiryCustomFieldTypeMeta).map(([value, meta]) => (
                <DropdownMenuRadioItem key={value} value={value}>
                  {meta.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        {hasSelectableOptions ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onEditOptions}>
              Edit options
              <span className="ml-auto text-xs text-muted-foreground">
                {optionCount}
              </span>
            </DropdownMenuItem>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={moveUpDisabled} onSelect={onMoveUp}>
          Move up
        </DropdownMenuItem>
        <DropdownMenuItem disabled={moveDownDisabled} onSelect={onMoveDown}>
          Move down
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={deleteDisabled} onSelect={onDelete} variant="destructive">
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
