/** FeatureGate block variant: locked upgrade card for content sections. */
"use client";

import { ArrowUpRight, Lock } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  getFeatureLabel,
  getRequiredPlanForUpgrade,
} from "../lib/utils";
import type { UpgradeActionProps } from "../types";

/* -------------------------------------------------------------------------- */
/*  Block Variant (Content Sections, Cards)                                   */
/* -------------------------------------------------------------------------- */

export function BlockGate({
  feature,
  plan,
  description,
  upgradeAction,
  className,
}: {
  feature: PlanFeature;
  plan: PlanTier;
  description?: string;
  upgradeAction?: UpgradeActionProps;
  className?: string;
}) {
  const featureLabel = getFeatureLabel(feature);
  const planLabel = getRequiredPlanLabel(feature);
  const featureDescription = description ?? getUpgradeDescription(feature);
  const ctaText =
    upgradeAction?.ctaLabel ??
    getUpgradeCtaText(plan, getRequiredPlanForUpgrade(feature));

  return (
    <div
      role="region"
      aria-label={`Premium feature: ${featureLabel} — requires ${planLabel} plan`}
      className={cn("flex flex-col gap-6", className)}
    >
      <Card className="border-border/70 bg-card/50">
        <CardHeader className="gap-3 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
              <Lock className="size-4 text-muted-foreground" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">{featureLabel}</CardTitle>
                <Badge variant="secondary">{planLabel}</Badge>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 pt-0">
          <p className="text-sm leading-6 text-muted-foreground">
            {featureDescription}
          </p>
          {ctaText && upgradeAction ? (
            <div>
              <UpgradeButton
                userId={upgradeAction.userId}
                businessId={upgradeAction.businessId}
                businessSlug={upgradeAction.businessSlug}
                currentPlan={upgradeAction.currentPlan}
                size="default"
              >
                <ArrowUpRight data-icon="inline-start" />
                {ctaText}
              </UpgradeButton>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page Variant (Full Pages, Major Features)                                 */
/* -------------------------------------------------------------------------- */

