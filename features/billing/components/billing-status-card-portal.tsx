"use client";

/** Manage-billing and cancel sections of the billing status card. */

import { CircleMinus, CreditCard } from "lucide-react";

import { Button } from "@/components/ui/button";

export function BillingPortalSections({
  canManageBilling,
  canManageInPortal,
  portalHref,
}: {
  canManageBilling: boolean;
  canManageInPortal: boolean;
  portalHref: string;
}) {
  return (
    <>
      {/* Manage billing information */}
      {canManageBilling && canManageInPortal ? (
        <section
          aria-labelledby="billing-manage-heading"
          className="flex flex-col gap-2"
        >
          <h2
            id="billing-manage-heading"
            className="text-sm font-semibold text-foreground"
          >
            Manage billing information
          </h2>
          <p className="text-sm text-muted-foreground">
            Edit payment method, see your invoices and more
          </p>
          <div>
            <Button variant="outline" size="sm" asChild>
              <a href={portalHref} target="_blank" rel="noopener noreferrer">
                <CreditCard data-icon="inline-start" />
                View billing details
              </a>
            </Button>
          </div>
        </section>
      ) : null}

      {/* Cancel */}
      {canManageBilling && canManageInPortal ? (
        <section
          aria-labelledby="billing-cancel-heading"
          className="flex flex-col gap-2"
        >
          <h2
            id="billing-cancel-heading"
            className="text-sm font-semibold text-foreground"
          >
            Cancel your subscription
          </h2>
          <p className="text-sm text-muted-foreground">
            Your business returns to the Free plan at the end of the billing
            period
          </p>
          <div>
            <Button
              variant="outline"
              size="sm"
              className="text-destructive-ink hover:text-destructive-ink"
              asChild
            >
              <a href={portalHref} target="_blank" rel="noopener noreferrer">
                <CircleMinus data-icon="inline-start" />
                Cancel plan
              </a>
            </Button>
          </div>
        </section>
      ) : null}
    </>
  );
}
