/**
 * Project-field card for the service form: sortable field shell, editor controls by field kind, and option summary.
 *
 * Extracted from `service-form-cards.tsx`.
 */
"use client";

import {
  useSortable,
} from "@dnd-kit/sortable";
import {
  useCallback,
  type CSSProperties,
} from "react";
import {
  GripVertical,
  PencilLine,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  getInquiryFormFieldInputName,
  type InquiryCustomFieldType,
  type InquiryFormFieldDefinition,
} from "@/features/inquiries/form-config";
import { cn } from "@/lib/utils";

import { inquirySortableTransition, isWideField, getFieldId, getFieldTypeLabel, getSystemFieldTitle } from "./service-form-utils";

import { FieldCardMenu } from "./service-form-cards";

import { ProjectFieldEditorControl } from "./service-form-project-field-editor";

export function ProjectFieldCard({
  cardRef,
  field,
  index,
  inputRef,
  isEntering,
  isExiting,
  isPending,
  onChangeCustomType,
  onEditOptions,
  onMove,
  onRemove,
  onUpdate,
  totalFields,
}: {
  cardRef?: (node: HTMLDivElement | null) => void;
  field: InquiryFormFieldDefinition;
  index: number;
  inputRef: (node: HTMLInputElement | null) => void;
  isEntering: boolean;
  isExiting: boolean;
  isPending: boolean;
  onChangeCustomType: (fieldId: string, fieldType: InquiryCustomFieldType) => void;
  onEditOptions: (fieldId: string) => void;
  onMove: (fieldId: string, direction: "up" | "down") => void;
  onRemove: (fieldId: string) => void;
  onUpdate: (fieldId: string, patch: Partial<InquiryFormFieldDefinition>) => void;
  totalFields: number;
}) {
  const fieldId = getFieldId(field);
  const {
    attributes,
    listeners,
    setActivatorNodeRef,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: fieldId,
    disabled: isPending || isExiting,
    transition: inquirySortableTransition,
  });
  const isSystem = field.kind === "system";
  const isHiddenSystemField = isSystem && !field.enabled;
  const isLockedRequired = isSystem && field.key === "details";
  const canToggleEnabled = isSystem && !isLockedRequired;
  const canToggleRequired =
    field.kind === "custom"
      ? true
      : field.key !== "attachment" && !isLockedRequired;
  const hasSelectableOptions =
    field.kind === "custom" &&
    (field.fieldType === "select" || field.fieldType === "multi_select");
  const optionCount =
    field.kind === "custom" ? (field.options?.length ?? 0) : 0;
  const fieldIsWide = isWideField(field);
  const title =
    field.label || (isSystem ? getSystemFieldTitle(field) : "New field");
  const inputId = `editor-${getInquiryFormFieldInputName(field)}`;
  const sortableStyle = {
    transform: transform
      ? `translate3d(${Math.round(transform.x)}px, ${Math.round(transform.y)}px, 0)`
      : undefined,
    transition,
    willChange: isDragging ? "transform" : undefined,
  } satisfies CSSProperties;
  const handleCardRef = useCallback(
    (node: HTMLDivElement | null) => {
      setNodeRef(node);
      cardRef?.(node);
    },
    [cardRef, setNodeRef],
  );

  return (
    <div
      className={cn(
        "flex gap-2",
        fieldIsWide && "sm:col-span-2",
        isDragging && "relative z-10 drop-shadow-lg",
      )}
      ref={handleCardRef}
      style={sortableStyle}
    >
      <button
        aria-label={`Reorder ${title}`}
        className="mt-1 shrink-0 cursor-grab touch-none self-start text-muted-foreground/50 transition-colors hover:text-muted-foreground active:cursor-grabbing"
        disabled={isPending || isExiting}
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>

      <div
        className="motion-list-item flex min-w-0 flex-1 flex-col gap-1.5 rounded-lg p-2"
        data-motion-state={
          isExiting ? "exiting" : isEntering ? "entering" : undefined
        }
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <div className="group flex min-w-0 flex-1 items-center gap-1.5">
            <input
                aria-label={`${title} label`}
                className="min-w-0 flex-1 bg-transparent px-0 py-0 text-sm font-medium text-foreground outline-none"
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
                ref={inputRef}
                value={field.label}
              />
            <PencilLine className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-focus-within:opacity-70 group-hover:opacity-70" />
          </div>
          <span className="ml-auto flex shrink-0 items-center gap-1">
            <Badge
              variant={
                isHiddenSystemField
                  ? "outline"
                  : field.required
                    ? "secondary"
                    : "outline"
              }
            >
              {isHiddenSystemField
                ? "Hidden"
                : field.required
                  ? "Required"
                  : "Optional"}
            </Badge>
            <FieldCardMenu
              deleteDisabled={isSystem || isPending}
              hasSelectableOptions={hasSelectableOptions}
              moveDownDisabled={isPending || index === totalFields - 1}
              moveUpDisabled={isPending || index === 0}
              optionCount={optionCount}
              requiredChecked={field.required}
              requiredDisabled={
                !canToggleRequired ||
                (isSystem && !field.enabled) ||
                isPending
              }
              showChecked={field.kind === "system" ? field.enabled : true}
              showDisabled={
                field.kind === "custom" || !canToggleEnabled || isPending
              }
              title={title}
              typeDisabled={field.kind !== "custom" || isPending}
              typeLabel={getFieldTypeLabel(field)}
              typeValue={
                field.kind === "custom" ? field.fieldType : undefined
              }
              onDelete={() => onRemove(fieldId)}
              onEditOptions={() => onEditOptions(fieldId)}
              onMoveDown={() => onMove(fieldId, "down")}
              onMoveUp={() => onMove(fieldId, "up")}
              onRequiredChange={(required) =>
                onUpdate(fieldId, { required })
              }
              onShowChange={(enabled) => {
                if (field.kind !== "system") {
                  return;
                }

                onUpdate(fieldId, {
                  enabled,
                  required:
                    field.key === "attachment"
                      ? false
                      : enabled
                        ? field.required
                        : false,
                });
              }}
              onTypeChange={(fieldType) =>
                onChangeCustomType(fieldId, fieldType)
              }
            />
          </span>
        </div>
        <ProjectFieldEditorControl
          field={field}
          inputId={inputId}
          isPending={isPending}
          onEditOptions={() => onEditOptions(fieldId)}
          onUpdate={(patch) => onUpdate(fieldId, patch)}
        />
      </div>
    </div>
  );
}
