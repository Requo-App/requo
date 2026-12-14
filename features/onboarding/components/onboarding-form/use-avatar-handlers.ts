"use client";

import type { Dispatch, SetStateAction } from "react";
import { toast } from "@/components/shared/notify";

/** Avatar/logo file selection: 2 MB guard plus blob preview URL lifecycle. */
export function useOnboardingAvatarHandlers({
  setAvatarPreviewUrl,
  setBusinessAvatarPreviewUrl,
}: {
  setAvatarPreviewUrl: Dispatch<SetStateAction<string | null>>;
  setBusinessAvatarPreviewUrl: Dispatch<SetStateAction<string | null>>;
}) {
  function handleAvatarSelection(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];

    if (!file) {
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error("Profile photo must be under 2 MB.");
      event.currentTarget.value = "";
      return;
    }

    const url = URL.createObjectURL(file);
    setAvatarPreviewUrl((prev) => {
      if (prev && prev.startsWith("blob:")) {
        URL.revokeObjectURL(prev);
      }
      return url;
    });
  }

  function handleBusinessAvatarSelection(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];

    if (!file) {
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error("Business logo must be under 2 MB.");
      event.currentTarget.value = "";
      return;
    }

    const url = URL.createObjectURL(file);
    setBusinessAvatarPreviewUrl((prev) => {
      if (prev && prev.startsWith("blob:")) {
        URL.revokeObjectURL(prev);
      }
      return url;
    });
  }

  return { handleAvatarSelection, handleBusinessAvatarSelection };
}
