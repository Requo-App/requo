"use client";

/**
 * Project-field FLIP animation effects for the service form: rect tracking,
 * layout animation on reorder, reduced-motion preference, timer cleanup.
 * Refs are created by the owning component and passed in so the draft hook
 * can reset animations without a hook-order cycle.
 */

import { useEffect, useLayoutEffect, useState, type MutableRefObject } from "react";

import type { InquiryFormFieldDefinition } from "@/features/inquiries/form-config";

import { clearProjectFieldTimers, getFieldId } from "./service-form-utils";

export function useProjectFieldAnimations(args: {
  projectFields: InquiryFormFieldDefinition[];
  projectFieldCardRefs: MutableRefObject<Map<string, HTMLDivElement | null>>;
  projectFieldRectsRef: MutableRefObject<Map<string, DOMRect>>;
  projectFieldAnimationsRef: MutableRefObject<Map<string, Animation>>;
  projectFieldTimeoutsRef: MutableRefObject<number[]>;
  skipNextProjectFieldLayoutAnimationRef: MutableRefObject<boolean>;
}) {
  const {
    projectFields,
    projectFieldCardRefs,
    projectFieldRectsRef,
    projectFieldAnimationsRef,
    projectFieldTimeoutsRef,
    skipNextProjectFieldLayoutAnimationRef,
  } = args;
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useLayoutEffect(() => {
    const nextRects = new Map<string, DOMRect>();

    for (const field of projectFields) {
      const fieldId = getFieldId(field);
      const node = projectFieldCardRefs.current.get(fieldId);

      if (!node) {
        continue;
      }

      const nextRect = node.getBoundingClientRect();
      nextRects.set(fieldId, nextRect);

      if (prefersReducedMotion || skipNextProjectFieldLayoutAnimationRef.current) {
        continue;
      }

      const previousRect = projectFieldRectsRef.current.get(fieldId);

      if (!previousRect) {
        continue;
      }

      const deltaX = previousRect.left - nextRect.left;
      const deltaY = previousRect.top - nextRect.top;

      if (Math.abs(deltaX) < 1 && Math.abs(deltaY) < 1) {
        continue;
      }

      const currentAnimation = projectFieldAnimationsRef.current.get(fieldId);
      currentAnimation?.cancel();

      const animation = node.animate(
        [
          { transform: `translate(${deltaX}px, ${deltaY}px)` },
          { transform: "translate(0px, 0px)" },
        ],
        {
          duration: 240,
          easing: "cubic-bezier(0.32, 0.72, 0, 1)",
        },
      );

      projectFieldAnimationsRef.current.set(fieldId, animation);

      void animation.finished
        .catch(() => undefined)
        .then(() => {
          if (projectFieldAnimationsRef.current.get(fieldId) === animation) {
            projectFieldAnimationsRef.current.delete(fieldId);
          }
        });
    }

    if (skipNextProjectFieldLayoutAnimationRef.current) {
      skipNextProjectFieldLayoutAnimationRef.current = false;
    }

    projectFieldRectsRef.current = nextRects;
  }, [prefersReducedMotion, projectFields, projectFieldAnimationsRef, projectFieldCardRefs, projectFieldRectsRef, skipNextProjectFieldLayoutAnimationRef]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefersReducedMotion(mediaQuery.matches);
    update();
    mediaQuery.addEventListener("change", update);
    return () => mediaQuery.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    return () => clearProjectFieldTimers(projectFieldTimeoutsRef);
  }, [projectFieldTimeoutsRef]);

  return { prefersReducedMotion };
}
