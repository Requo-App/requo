/** FeatureGate page variant: preview demo or empty-state upgrade card. */
"use client";

import { type ReactNode } from "react";
import { ArrowUpRight, Lock } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { UpgradeButton } from "@/features/billing/components/upgrade-button";
import { planMeta, type PlanTier } from "@/lib/plans/plans";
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

export function PageGate({
  feature,
  plan,
  description,
  upgradeAction,
  previewContent,
  className,
}: {
  feature: PlanFeature;
  plan: PlanTier;
  description?: string;
  upgradeAction?: UpgradeActionProps;
  previewContent?: ReactNode;
  className?: string;
}) {
  const featureLabel = getFeatureLabel(feature);
  const planLabel = getRequiredPlanLabel(feature);
  const featureDescription = description ?? getUpgradeDescription(feature);
  const ctaText =
    upgradeAction?.ctaLabel ??
    getUpgradeCtaText(plan, getRequiredPlanForUpgrade(feature));

  // With preview content: show demo + badge + banner
  if (previewContent) {
    return (
      <div
        className={cn("flex flex-col gap-4", className)}
        role="region"
        aria-label={`${featureDescription} — requires ${planLabel} plan`}
      >
        <div className="relative">
          <div className="absolute right-2 top-2 z-10">
            <Badge variant="secondary">Demo data</Badge>
          </div>
          <div aria-hidden="true">{previewContent}</div>
        </div>
        <Card className="border-border/70 bg-card/50">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                <Lock className="size-4 text-muted-foreground" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">{featureLabel}</p>
                  <Badge variant="secondary" className="text-xs">
                    {planLabel}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {featureDescription}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  You&apos;re currently on the {planMeta[plan].label} plan.
                </p>
              </div>
            </div>
            {ctaText && upgradeAction ? (
              <UpgradeButton
                userId={upgradeAction.userId}
                businessId={upgradeAction.businessId}
                businessSlug={upgradeAction.businessSlug}
                currentPlan={upgradeAction.currentPlan}
                size="sm"
                className="shrink-0"
              >
                <ArrowUpRight data-icon="inline-start" />
                {ctaText}
              </UpgradeButton>
            ) : null}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Without preview: show empty-state upgrade card
  return (
    <div
      className={cn("flex min-h-[400px] items-center justify-center p-6", className)}
      role="region"
      aria-label={`${featureDescription} — requires ${planLabel} plan`}
    >
      <Card className="w-full max-w-md border-border/70 bg-card/50">
        <CardHeader className="gap-4 pb-4 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-xl border border-border/70 bg-muted/40">
            <Lock className="size-6 text-muted-foreground" aria-hidden="true" />
          </div>
          <div>
            <div className="mb-2 flex items-center justify-center gap-2">
              <CardTitle className="text-lg">{featureLabel}</CardTitle>
              <Badge variant="secondary">{planLabel}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{featureDescription}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              You&apos;re currently on the {planMeta[plan].label} plan.{" "}
              {featureLabel} is included in {planLabel} and above.
            </p>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4 pt-0">
          {ctaText && upgradeAction ? (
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
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

