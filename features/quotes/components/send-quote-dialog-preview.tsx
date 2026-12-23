"use client";

/** Inline quote-preview step of the send dialog. */

import {
  ArrowLeft,
} from "lucide-react";

import { useBrand } from "@/components/providers/brand-provider";
import { Button } from "@/components/ui/button";
import {
  ResponsiveOverlayBody,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from "@/components/ui/responsive-overlay";
import { QuotePreview } from "@/features/quotes/components/quote-preview";
import type { SendQuoteDialogProps } from "./send-quote-dialog-types";
export function SendQuotePreviewStep({
  previewData,
  customerName,
  onBack,
}: {
  previewData: NonNullable<SendQuoteDialogProps["previewData"]>;
  customerName: string;
  onBack: () => void;
}) {
  const { productName } = useBrand();

  return (
            <>
              <ResponsiveOverlayHeader>
                <ResponsiveOverlayTitle>Quote preview</ResponsiveOverlayTitle>
                <ResponsiveOverlayDescription>
                  This is what {customerName} will see.
                </ResponsiveOverlayDescription>
              </ResponsiveOverlayHeader>

              <ResponsiveOverlayBody className="flex flex-col gap-4 pt-1">
                <div className="relative max-h-[60vh] overflow-y-auto rounded-lg border border-border/60">
                  <div className="pointer-events-none select-none">
                    <QuotePreview
                      businessName={previewData.businessName}
                      businessLogoStoragePath={previewData.businessLogoStoragePath}
                      businessSlug={previewData.businessSlug}
                      quoteNumber={previewData.quoteNumber}
                      title={
                        previewData.version > 1
                          ? `${previewData.title} (v${previewData.version})`
                          : previewData.title
                      }
                      customerName={previewData.customerName}
                      customerEmail={previewData.customerEmail}
                      currency={previewData.currency}
                      validUntil={previewData.validUntil}
                      notes={previewData.notes}
                      terms={previewData.terms}
                      items={previewData.items}
                      scopeBlocks={previewData.scopeBlocks}
                      paymentSchedule={previewData.paymentSchedule}
                      subtotalInCents={previewData.subtotalInCents}
                      discountInCents={previewData.discountInCents}
                      taxInCents={previewData.taxInCents}
                      taxLabel={previewData.taxLabel}
                      totalInCents={previewData.totalInCents}
                      variant="bare"
                    />
                    {previewData.showWatermark ? (
                      <div className="relative flex justify-end px-4 py-3">
                        <div className="flex items-center gap-2 rounded-full border border-border/70 bg-muted px-3 py-1.5 text-xs font-semibold text-foreground">
                          Made with {productName}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </ResponsiveOverlayBody>

              <ResponsiveOverlayFooter>
                <Button
                  className="w-full"
                  onClick={() => onBack()}
                  type="button"
                  variant="outline"
                >
                  <ArrowLeft data-icon="inline-start" />
                  Back to send
                </Button>
              </ResponsiveOverlayFooter>
            </>
  );
}
