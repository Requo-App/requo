/** FeatureGate action variant: disabled trigger with tooltip + upgrade popover. */
"use client";

import { useState, type ReactElement } from "react";
import { ArrowUpRight, Lock } from "lucide-react";

import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { UpgradeButton } from "@/features/billing/components/upgrade-button";
import type { PlanTier } from "@/lib/plans/plans";
import {
  type PlanFeature,
} from "@/lib/plans/entitlements";
import { cn } from "@/lib/utils";

import {
  getRequiredPlanLabel,
  getUpgradeCtaText,
  getUpgradeDescription,
  getRequiredPlanForUpgrade,
} from "../lib/utils";
import type { UpgradeActionProps } from "../types";

/* -------------------------------------------------------------------------- */
/*  Action Variant (Buttons, Links, Interactive Elements)                     */
/* -------------------------------------------------------------------------- */

export function ActionGate({
  feature,
  plan,
  description,
  upgradeAction,
  showTooltip,
  className,
  children,
}: {
  feature: PlanFeature;
  plan: PlanTier;
  description?: string;
  upgradeAction?: UpgradeActionProps;
  showTooltip: boolean;
  className?: string;
  children: ReactElement;
}) {
  const [open, setOpen] = useState(false);

  const requiredPlanLabel = getRequiredPlanLabel(feature);
  const featureDescription = description ?? getUpgradeDescription(feature);
  const ctaText =
    upgradeAction?.ctaLabel ??
    getUpgradeCtaText(plan, getRequiredPlanForUpgrade(feature));

  const trigger = (
    <div
      role="group"
      aria-label={`${requiredPlanLabel} plan required`}
      aria-disabled="true"
      tabIndex={0}
      className={cn(
        "relative inline-flex min-h-11 min-w-11 cursor-not-allowed items-center justify-center md:min-h-0 md:min-w-0",
        className,
      )}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOpen(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }
      }}
    >
      <div className="pointer-events-none opacity-50" aria-hidden="true" inert={true}>
        {children}
      </div>
    </div>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {showTooltip ? (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>{trigger}</PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent side="top">
              <Lock className="mr-1 inline size-3" aria-hidden="true" />
              Requires {requiredPlanLabel} plan
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : (
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      )}

      <PopoverContent
        align="center"
        className="w-72 motion-reduce:!animate-none motion-reduce:!duration-0"
      >
        <PopoverHeader>
          <PopoverTitle>{requiredPlanLabel} Plan</PopoverTitle>
          <PopoverDescription>{featureDescription}</PopoverDescription>
        </PopoverHeader>
        {ctaText && upgradeAction ? (
          <UpgradeButton
            userId={upgradeAction.userId}
            businessId={upgradeAction.businessId}
            businessSlug={upgradeAction.businessSlug}
            currentPlan={upgradeAction.currentPlan}
            size="sm"
            className="min-h-11 min-w-11 md:min-h-0 md:min-w-0"
          >
            <ArrowUpRight data-icon="inline-start" />
            {ctaText}
          </UpgradeButton>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
