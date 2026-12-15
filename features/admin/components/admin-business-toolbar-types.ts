/** Admin business toolbar shared types and overridable plans. */

import type { PlanTier } from "@/lib/plans/plans";
import type { SubscriptionStatus } from "@/lib/billing/types";

export type AdminBusinessToolbarStatus = "active" | "archived" | "deleted";

export type AdminBusinessToolbarProps = {
  businessId: string;
  businessName: string;
  isSelfHosted: boolean;
  status: AdminBusinessToolbarStatus;
  /**
   * The business's subscription, or null when on the free plan. Drives
   * the plan-modal default and whether Cancel is available.
   */
  subscription: {
    plan: string;
    status: SubscriptionStatus;
  } | null;
};

export type InputModal = "plan" | "cancel" | null;

export type PendingConfirm = {
  kind: "plan" | "cancel" | "archive" | "restore" | "delete";
  label: string;
  description?: string;
  confirmLabel: string;
  plan?: Exclude<PlanTier, "free">;
  reason?: string;
};

export const OVERRIDABLE_PLANS: ReadonlyArray<Exclude<PlanTier, "free">> = [
  "pro",
  "business",
];
