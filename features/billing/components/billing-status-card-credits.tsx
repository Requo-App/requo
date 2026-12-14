"use client";

/** Credits usage section and credits dialog of the billing status card. */

import type { Dispatch, SetStateAction } from "react";
import Link from "next/link";
import { BellRing, ChartColumn, Mail, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { UpgradeButton } from "@/features/billing/components/upgrade-button";
import { getBusinessAnalyticsPath } from "@/features/businesses/routes";
import type { BusinessBillingOverview } from "@/features/billing/types";
import { planMeta } from "@/lib/plans";

import { UsageBar } from "./billing-status-card-rows";
import type { BillingPlanUsage } from "./billing-status-card-utils";

export function CreditsSection({
  planUsage,
  canManageBilling,
  canManageInPortal,
  portalHref,
  currentPlan,
  currency,
  billing,
  userId,
  businessId,
  businessSlug,
  emailsLimit,
  autoFollowUpEmailsLimit,
  setCreditsDialogOpen,
}: {
  planUsage: BillingPlanUsage;
  canManageBilling: boolean;
  canManageInPortal: boolean;
  portalHref: string;
  currentPlan: BusinessBillingOverview["currentPlan"];
  currency: BusinessBillingOverview["billingCurrency"];
  billing: BusinessBillingOverview;
  userId: string;
  businessId: string;
  businessSlug: string;
  emailsLimit: number | null;
  autoFollowUpEmailsLimit: number | null;
  setCreditsDialogOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <section
      aria-labelledby="billing-credits-heading"
      className="flex flex-col gap-2"
    >
      <h2
        id="billing-credits-heading"
        className="text-sm font-semibold text-foreground"
      >
        Credits
      </h2>
      <p className="text-sm text-muted-foreground">
        Credits are used by AI quote drafts, the assistant, and agent chats.
      </p>

      <Card className="border-border/75 bg-card">
        <CardContent className="flex flex-col gap-5 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm text-foreground">
              <Sparkles
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <span>
                <span className="font-semibold">
                  {planUsage.aiCredits.limit.toLocaleString()} credits
                </span>{" "}
                <span className="text-muted-foreground">/month</span>
              </span>
            </p>
            {canManageBilling ? (
              canManageInPortal ? (
                <Button size="sm" asChild>
                  <a
                    href={portalHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Manage
                  </a>
                </Button>
              ) : currentPlan !== "business" ? (
                <UpgradeButton
                  currency={currency}
                  currentPlan={currentPlan}
                  qrPh={billing.qrPh}
                  userId={userId}
                  businessId={businessId}
                  businessSlug={businessSlug}
                >
                  Manage
                </UpgradeButton>
              ) : null
            ) : null}
          </div>

          <UsageBar
            ariaLabel="AI credits remaining this month"
            used={planUsage.aiCredits.used}
            limit={planUsage.aiCredits.limit}
            unit="credits"
            note="Resets monthly"
          />

          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <p className="flex items-center gap-2 text-sm text-foreground">
              <Mail
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <span>
                <span className="font-semibold">
                  {emailsLimit === null
                    ? "Unlimited email sends"
                    : `${emailsLimit.toLocaleString()} email sends`}
                </span>{" "}
                {emailsLimit === null ? null : (
                  <span className="text-muted-foreground">/month</span>
                )}
              </span>
            </p>
            <UsageBar
              ariaLabel="Requo email sends remaining this month"
              used={planUsage.emailsSent}
              limit={emailsLimit ?? planUsage.emailsSent}
              unit="emails"
              note={`Included in ${planMeta[currentPlan].label}`}
            />
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <p className="flex items-center gap-2 text-sm text-foreground">
              <BellRing
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <span>
                <span className="font-semibold">
                  {autoFollowUpEmailsLimit === null
                    ? "Unlimited auto follow-ups"
                    : autoFollowUpEmailsLimit === 0
                      ? "No auto follow-ups"
                      : `${autoFollowUpEmailsLimit.toLocaleString()} auto follow-ups`}
                </span>{" "}
                {autoFollowUpEmailsLimit ? (
                  <span className="text-muted-foreground">/month</span>
                ) : null}
              </span>
            </p>
            {autoFollowUpEmailsLimit ? (
              <UsageBar
                ariaLabel="Auto follow-up emails remaining this month"
                used={planUsage.autoFollowUpEmailsSent}
                limit={autoFollowUpEmailsLimit}
                unit="emails"
                note={`Included in ${planMeta[currentPlan].label}`}
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                Automatic follow-ups are available on Pro and Business.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href={getBusinessAnalyticsPath(businessSlug)}>
                <ChartColumn data-icon="inline-start" />
                View usage
              </Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => setCreditsDialogOpen(true)}
            >
              How credits work
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

export function CreditsDialog({
  creditsDialogOpen,
  setCreditsDialogOpen,
}: {
  creditsDialogOpen: boolean;
  setCreditsDialogOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <Dialog open={creditsDialogOpen} onOpenChange={setCreditsDialogOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>How credits work</DialogTitle>
          <DialogDescription>
            One monthly allowance covers every AI feature in your business.
          </DialogDescription>
        </DialogHeader>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted-foreground">
          <li>AI quote draft: 3 credits per draft.</li>
          <li>Quote improvement: 2 credits per run.</li>
          <li>Assistant or agent message: 1 credit each.</li>
          <li>Unused credits reset at the start of each month.</li>
          <li>Upgrade your plan for a larger monthly allowance.</li>
        </ul>
      </DialogContent>
    </Dialog>
  );
}
