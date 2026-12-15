"use client";

import type { ReactNode } from "react";

import {
  setUsageLimits,
  type UsageLimitsByTier,
} from "@/lib/plans/usage-limits-store";

/**
 * Applies deployment-configured plan limits in the browser before children
 * render. Server components are initialized separately in `app/layout.tsx`.
 */
export function PlanLimitsProvider({
  limits,
  children,
}: {
  limits: UsageLimitsByTier;
  children: ReactNode;
}) {
  setUsageLimits(limits);
  return <>{children}</>;
}
