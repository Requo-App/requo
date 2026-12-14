"use client";

/**
 * Drag-and-drop wiring for service-form project fields: pointer/keyboard
 * sensors plus drag start/cancel/end handlers (end commits the reorder via
 * `arrayMove` and suppresses the next FLIP layout animation).
 */

import { useSensor, useSensors, PointerSensor, KeyboardSensor, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";

import type { InquiryFormFieldDefinition } from "@/features/inquiries/form-config";

import { getFieldId } from "./service-form-utils";

export function useProjectFieldDrag(args: {
  setProjectFields: Dispatch<SetStateAction<InquiryFormFieldDefinition[]>>;
  skipNextProjectFieldLayoutAnimationRef: MutableRefObject<boolean>;
  onResetAnimations: () => void;
}) {
  const {
    setProjectFields,
    skipNextProjectFieldLayoutAnimationRef,
    onResetAnimations,
  } = args;

  const projectFieldSensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  function handleProjectFieldDragStart() {
    onResetAnimations();
  }

  function handleProjectFieldDragCancel() {
    skipNextProjectFieldLayoutAnimationRef.current = false;
  }

  function handleProjectFieldDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    skipNextProjectFieldLayoutAnimationRef.current = true;
    setProjectFields((currentFields) => {
      const activeIndex = currentFields.findIndex(
        (field) => getFieldId(field) === active.id,
      );
      const overIndex = currentFields.findIndex(
        (field) => getFieldId(field) === over.id,
      );

      if (activeIndex < 0 || overIndex < 0) {
        return currentFields;
      }

      return arrayMove(currentFields, activeIndex, overIndex);
    });
  }

  return {
    projectFieldSensors,
    handleProjectFieldDragStart,
    handleProjectFieldDragCancel,
    handleProjectFieldDragEnd,
  };
}
