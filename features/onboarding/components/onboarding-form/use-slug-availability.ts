"use client";

import { useRef, useState } from "react";

export type SlugAvailability = "idle" | "checking" | "available" | "taken";

/** Debounced business-slug availability check against the public API. */
export function useOnboardingSlugAvailability() {
  const [slugAvailability, setSlugAvailability] =
    useState<SlugAvailability>("idle");
  const slugCheckTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function checkSlugAvailability(slug: string) {
    if (slugCheckTimeoutRef.current) {
      clearTimeout(slugCheckTimeoutRef.current);
    }

    if (!slug || slug.length < 2) {
      setSlugAvailability("idle");
      return;
    }

    setSlugAvailability("checking");

    slugCheckTimeoutRef.current = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/business/check-slug?slug=${encodeURIComponent(slug)}`,
        );
        const data = await response.json();
        setSlugAvailability(data.available ? "available" : "taken");
      } catch {
        setSlugAvailability("idle");
      }
    }, 400);
  }

  return { checkSlugAvailability, slugAvailability };
}
