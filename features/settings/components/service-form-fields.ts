"use client";

/**
 * Project-field actions for the service form: field update/move/remove/add,
 * custom-field option editing, drag sensors/handlers, pending-focus effect,
 * and plan-limit derivations. Draft state itself lives in
 * `useServiceFormDraft`; this hook receives its setters.
 */

import { useEffect, useMemo, useState, type Dispatch, type MutableRefObject, type SetStateAction } from "react";

import { arrayMove } from "@dnd-kit/sortable";

import {
  getInquiryCustomFieldLimit,
  getPublicInquiryAttachmentHelpText,
} from "@/features/inquiries/plan-rules";
import type {
  InquiryCustomFieldType,
  InquiryFieldOption,
  InquiryFormFieldDefinition,
} from "@/features/inquiries/form-config";
import type { PlanTier } from "@/lib/plans/plans";

import {
  createCustomFieldDraft,
  createFieldOptionDraft,
  getFieldId,
  scheduleProjectFieldTimeout,
} from "./service-form-utils";
import { useProjectFieldDrag } from "./service-form-drag";

export function useProjectFieldActions(args: {
  projectFields: InquiryFormFieldDefinition[];
  activeProjectFields: InquiryFormFieldDefinition[];
  setProjectFields: Dispatch<SetStateAction<InquiryFormFieldDefinition[]>>;
  setEnteringProjectFieldIds: Dispatch<SetStateAction<string[]>>;
  setExitingProjectFieldIds: Dispatch<SetStateAction<string[]>>;
  setPendingProjectFieldFocusId: Dispatch<SetStateAction<string | null>>;
  exitingProjectFieldIds: string[];
  pendingProjectFieldFocusId: string | null;
  plan: PlanTier;
  prefersReducedMotion: boolean;
  skipNextProjectFieldLayoutAnimationRef: MutableRefObject<boolean>;
  projectFieldTimeoutsRef: MutableRefObject<number[]>;
  projectFieldLabelInputRefs: MutableRefObject<Map<string, HTMLInputElement | null>>;
  onResetAnimations: () => void;
}) {
  const {
    projectFields,
    activeProjectFields,
    setProjectFields,
    setEnteringProjectFieldIds,
    setExitingProjectFieldIds,
    setPendingProjectFieldFocusId,
    exitingProjectFieldIds,
    pendingProjectFieldFocusId,
    plan,
    prefersReducedMotion,
    skipNextProjectFieldLayoutAnimationRef,
    projectFieldTimeoutsRef,
    projectFieldLabelInputRefs,
    onResetAnimations,
  } = args;
  const [addFieldDialogOpen, setAddFieldDialogOpen] = useState(false);
  const [optionsEditFieldId, setOptionsEditFieldId] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingProjectFieldFocusId) {
      return;
    }

    const input = projectFieldLabelInputRefs.current.get(pendingProjectFieldFocusId);

    if (!input) {
      return;
    }

    queueMicrotask(() => {
      input.focus();
      input.select();
      setPendingProjectFieldFocusId(null);
    });
  }, [pendingProjectFieldFocusId, projectFields, projectFieldLabelInputRefs, setPendingProjectFieldFocusId]);

  function updateProjectField(
    fieldId: string,
    patch: Partial<InquiryFormFieldDefinition>,
  ) {
    skipNextProjectFieldLayoutAnimationRef.current = true;
    setProjectFields((currentFields) =>
      currentFields.map((field) =>
        getFieldId(field) === fieldId ? ({ ...field, ...patch } as InquiryFormFieldDefinition) : field,
      ),
    );
  }

  function moveProjectField(fieldId: string, direction: "up" | "down") {
    setProjectFields((currentFields) => {
      const editableFieldIds = currentFields
        .filter(
          (field) =>
            !(field.kind === "system" && field.key === "attachment"),
        )
        .map((field) => getFieldId(field));
      const index = editableFieldIds.findIndex((currentId) => currentId === fieldId);

      if (index < 0) {
        return currentFields;
      }

      const nextIndex = direction === "up" ? index - 1 : index + 1;

      if (nextIndex < 0 || nextIndex >= editableFieldIds.length) {
        return currentFields;
      }

      const activeIndex = currentFields.findIndex(
        (field) => getFieldId(field) === fieldId,
      );
      const overIndex = currentFields.findIndex(
        (field) => getFieldId(field) === editableFieldIds[nextIndex],
      );

      if (activeIndex < 0 || overIndex < 0) {
        return currentFields;
      }

      return arrayMove(currentFields, activeIndex, overIndex);
    });
  }

  function removeProjectField(fieldId: string) {
    if (exitingProjectFieldIds.includes(fieldId)) {
      return;
    }

    setExitingProjectFieldIds((currentIds) =>
      currentIds.includes(fieldId) ? currentIds : [...currentIds, fieldId],
    );
    scheduleProjectFieldTimeout(
      projectFieldTimeoutsRef,
      () => {
        setProjectFields((currentFields) =>
          currentFields.filter((field) => getFieldId(field) !== fieldId),
        );
        setExitingProjectFieldIds((currentIds) =>
          currentIds.filter((currentId) => currentId !== fieldId),
        );
      },
      prefersReducedMotion ? 0 : 220,
    );
  }

  function addCustomField(fieldType: InquiryCustomFieldType = "short_text") {
    if (hasReachedCustomFieldLimit) {
      return;
    }

    const draft = createCustomFieldDraft({
      label: "New field",
      placeholder: "",
      fieldType,
    });
    const fieldId = getFieldId(draft);

    setProjectFields((currentFields) => [...currentFields, draft]);
    setEnteringProjectFieldIds((currentIds) =>
      currentIds.includes(fieldId) ? currentIds : [...currentIds, fieldId],
    );
    setPendingProjectFieldFocusId(fieldId);
    scheduleProjectFieldTimeout(
      projectFieldTimeoutsRef,
      () =>
        setEnteringProjectFieldIds((currentIds) =>
          currentIds.filter((currentId) => currentId !== fieldId),
        ),
      prefersReducedMotion ? 0 : 240,
    );
  }

  const optionsEditField = useMemo(() => {
    if (!optionsEditFieldId) return null;
    const field = projectFields.find(
      (f) => getFieldId(f) === optionsEditFieldId,
    );
    return field?.kind === "custom" ? field : null;
  }, [optionsEditFieldId, projectFields]);

  function changeCustomFieldType(
    fieldId: string,
    fieldType: InquiryCustomFieldType,
  ) {
    skipNextProjectFieldLayoutAnimationRef.current = true;
    setProjectFields((currentFields) =>
      currentFields.map((field) => {
        if (getFieldId(field) !== fieldId || field.kind !== "custom") {
          return field;
        }

        if (fieldType === "select" || fieldType === "multi_select") {
          return {
            ...field,
            fieldType,
            options:
              field.options?.length ? field.options : [createFieldOptionDraft()],
          };
        }

        return {
          ...field,
          fieldType,
          options: undefined,
        };
      }),
    );
  }

  function updateCustomFieldOption(
    fieldId: string,
    optionId: string,
    patch: Partial<InquiryFieldOption>,
  ) {
    skipNextProjectFieldLayoutAnimationRef.current = true;
    setProjectFields((currentFields) =>
      currentFields.map((field) => {
        if (
          getFieldId(field) !== fieldId ||
          field.kind !== "custom" ||
          !field.options
        ) {
          return field;
        }

        return {
          ...field,
          options: field.options.map((option) =>
            option.id === optionId ? { ...option, ...patch } : option,
          ),
        };
      }),
    );
  }

  function addCustomFieldOption(fieldId: string) {
    skipNextProjectFieldLayoutAnimationRef.current = true;
    setProjectFields((currentFields) =>
      currentFields.map((field) => {
        if (
          getFieldId(field) !== fieldId ||
          field.kind !== "custom" ||
          (field.fieldType !== "select" && field.fieldType !== "multi_select")
        ) {
          return field;
        }

        return {
          ...field,
          options: [...(field.options ?? []), createFieldOptionDraft()],
        };
      }),
    );
  }

  function removeCustomFieldOption(fieldId: string, optionId: string) {
    skipNextProjectFieldLayoutAnimationRef.current = true;
    setProjectFields((currentFields) =>
      currentFields.map((field) => {
        if (
          getFieldId(field) !== fieldId ||
          field.kind !== "custom" ||
          !field.options
        ) {
          return field;
        }

        return {
          ...field,
          options:
            field.options.length === 1
              ? field.options
              : field.options.filter((option) => option.id !== optionId),
        };
      }),
    );
  }

  const customProjectFieldCount = useMemo(
    () =>
      activeProjectFields.filter((field) => field.kind === "custom").length,
    [activeProjectFields],
  );
  const customFieldLimit = getInquiryCustomFieldLimit(plan);
  const hasReachedCustomFieldLimit =
    customProjectFieldCount >= customFieldLimit;
  const attachmentHelpText = getPublicInquiryAttachmentHelpText(plan);
  const {
    projectFieldSensors,
    handleProjectFieldDragStart,
    handleProjectFieldDragCancel,
    handleProjectFieldDragEnd,
  } = useProjectFieldDrag({
    setProjectFields,
    skipNextProjectFieldLayoutAnimationRef,
    onResetAnimations,
  });

  return {
    addFieldDialogOpen,
    setAddFieldDialogOpen,
    optionsEditFieldId,
    setOptionsEditFieldId,
    optionsEditField,
    updateProjectField,
    moveProjectField,
    removeProjectField,
    addCustomField,
    changeCustomFieldType,
    updateCustomFieldOption,
    addCustomFieldOption,
    removeCustomFieldOption,
    customFieldLimit,
    hasReachedCustomFieldLimit,
    attachmentHelpText,
    projectFieldSensors,
    handleProjectFieldDragStart,
    handleProjectFieldDragCancel,
    handleProjectFieldDragEnd,
  };
}
