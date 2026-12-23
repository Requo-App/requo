"use client";

import type { ReactNode } from "react";

import {
  setPublicSettings,
  type PublicSettings,
} from "@/lib/config/public";

/**
 * Applies deployment-configured public settings in the browser before children
 * render. The server initializes the same store in `app/layout.tsx`.
 */
export function PublicSettingsProvider({
  settings,
  children,
}: {
  settings: PublicSettings;
  children: ReactNode;
}) {
  setPublicSettings(settings);
  return <>{children}</>;
}
