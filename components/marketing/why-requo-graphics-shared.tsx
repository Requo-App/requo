"use client";

/** Shared in-view activation hook for the Why Requo showcase graphics. */

import {
  useInView,
  useReducedMotion,
} from "motion/react";

export function useIsActive(ref: React.RefObject<HTMLElement | null>) {
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const reduceMotion = useReducedMotion();
  return Boolean(inView) && !reduceMotion;
}

export type ParagraphPart = { text: string; className?: string };

export function Caret() {
  return (
    <span
      aria-hidden="true"
      className="why-graphic-caret ml-px inline-block h-[1.1em] w-px translate-y-[0.2em] why-surface-link"
    />
  );
}

export function renderParagraph(parts: ParagraphPart[], count: number) {
  let offset = 0;

  return parts.map((part) => {
    const start = offset;
    offset += part.text.length;
    if (count <= start) {
      return null;
    }
    return (
      <span className={part.className} key={part.text}>
        {part.text.slice(0, Math.min(part.text.length, count - start))}
      </span>
    );
  });
}
