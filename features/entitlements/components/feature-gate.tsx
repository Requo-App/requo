"use client";

import { type ReactElement, type ReactNode } from "react";

import { useIsSelfHostedDeployment } from "@/components/providers/deployment-mode-provider";
import type { PlanTier } from "@/lib/plans/plans";
import {
  hasFeatureAccess,
  type PlanFeature,
} from "@/lib/plans/entitlements";

import type { UpgradeActionProps } from "../types";

import { ActionGate } from "./feature-gate-action";
import { BlockGate } from "./feature-gate-block";
import { PageGate } from "./feature-gate-page";

type FeatureGateVariant = "action" | "block" | "page";

type FeatureGateProps = {
  /** Feature to check entitlement against */
  feature: PlanFeature;
  /** Current business plan */
  plan: PlanTier;
  /** Gating variant - determines UI behavior */
  variant: FeatureGateVariant;
  /** Value description for upgrade messaging (falls back to planFeatureDescriptions) */
  description?: string;
  /** Upgrade action props for checkout integration */
  upgradeAction?: UpgradeActionProps;
  /** The content to gate */
  children: ReactNode;
  /** Additional className */
  className?: string;
  /** For 'action' variant: whether to show tooltip (default: true) */
  showTooltip?: boolean;
  /** For 'page' variant: optional preview/demo content */
  previewContent?: ReactNode;
};

/**
 * FeatureGate - Unified component for all feature gating and upgrade UI
 * 
 * Three variants:
 * 
 * 1. **action** - For buttons, links, interactive elements
 *    - Disables element with 50% opacity
 *    - Shows tooltip on hover: "Requires [Plan] plan"
 *    - Click opens popover with upgrade CTA
 * 
 * 2. **block** - For content sections/cards
 *    - Shows upgrade card with lock icon, description, CTA
 *    - Does NOT render children in DOM when locked (secure)
 * 
 * 3. **page** - For full pages/features
 *    - With previewContent: Shows demo + "Demo data" badge + upgrade banner
 *    - Without previewContent: Shows empty-state upgrade card
 * 
 * @example
 * // Button gating
 * <FeatureGate feature="members" plan={plan} variant="action" upgradeAction={props}>
 *   <Button>Invite Member</Button>
 * </FeatureGate>
 * 
 * @example
 * // Content block gating
 * <FeatureGate feature="analyticsPerformance" plan={plan} variant="block" upgradeAction={props}>
 *   <AnalyticsChart data={data} />
 * </FeatureGate>
 * 
 * @example
 * // Page gating with preview
 * <FeatureGate 
 *   feature="exports" 
 *   plan={plan} 
 *   variant="page" 
 *   upgradeAction={props}
 *   previewContent={<DemoExport />}
 * >
 *   <RealExport />
 * </FeatureGate>
 */
export function FeatureGate({
  feature,
  plan,
  variant,
  description,
  upgradeAction,
  children,
  className,
  showTooltip = true,
  previewContent,
}: FeatureGateProps) {
  const isSelfHosted = useIsSelfHostedDeployment();

  // Self-hosted installations include the full product; Cloud plan gates do
  // not apply.
  if (isSelfHosted || hasFeatureAccess(plan, feature)) {
    return <>{children}</>;
  }

  // Locked state - render based on variant
  switch (variant) {
    case "action":
      return (
        <ActionGate
          feature={feature}
          plan={plan}
          description={description}
          upgradeAction={upgradeAction}
          showTooltip={showTooltip}
          className={className}
        >
          {children as ReactElement}
        </ActionGate>
      );

    case "block":
      return (
        <BlockGate
          feature={feature}
          plan={plan}
          description={description}
          upgradeAction={upgradeAction}
          className={className}
        />
      );

    case "page":
      return (
        <PageGate
          feature={feature}
          plan={plan}
          description={description}
          upgradeAction={upgradeAction}
          previewContent={previewContent}
          className={className}
        />
      );

    default:
      return <>{children}</>;
  }
}
