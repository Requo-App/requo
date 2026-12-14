"use client";

/** Line items section: quick actions, AI panels, reorderable items, totals. */

import { ChevronDown, FileText, Plus, Sparkles } from "lucide-react";

import {
  DashboardSection,
} from "@/components/shared/dashboard-layout";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { Separator } from "@/components/ui/separator";
import {
  calculateQuoteEditorTotals,
  formatQuoteMoney,
  parseCurrencyInputToCents,
} from "@/features/quotes/utils";
import { AiMissingInfoPanel } from "@/features/quotes/components/ai-missing-info-panel";
import { AiPricingReviewPanel } from "@/features/quotes/components/ai-pricing-review-panel";
import type { AiQuoteDraft } from "@/features/quote-drafting/types";
import { cn } from "@/lib/utils";

import type { QuoteEditorProps, EditorLineItem } from "./types";
import { LineItemCard } from "./line-item-row";
import { QuoteLineItemsReorderGroup } from "./quote-line-items-reorder-group";
import { TotalsRow } from "./totals-row";

import type { Dispatch, SetStateAction } from "react";

export function QuoteLineItemsSection({
  isAiGenerating,
  isPending,
  canUseAiGenerator,
  aiGenerateDisabled,
  onGenerateWithAi,
  onAddItem,
  pricingLibrary,
  onOpenTemplateLibrary,
  onOpenPricingLibrary,
  aiMissingInfo,
  aiClarificationMessage,
  itemsNeedingReview,
  items,
  currency,
  canRemoveItems,
  canSaveToPricing,
  onSaveToPricing,
  onUpdate,
  onRemove,
  onReorder,
  totals,
}: {
  isAiGenerating: boolean;
  isPending: boolean;
  canUseAiGenerator: boolean;
  aiGenerateDisabled: boolean;
  onGenerateWithAi: () => void;
  onAddItem: () => void;
  pricingLibrary: QuoteEditorProps["pricingLibrary"];
  onOpenTemplateLibrary: () => void;
  onOpenPricingLibrary: () => void;
  aiMissingInfo: AiQuoteDraft["missingInfo"];
  aiClarificationMessage: string | null;
  itemsNeedingReview: EditorLineItem[];
  items: EditorLineItem[];
  currency: string;
  canRemoveItems: boolean;
  canSaveToPricing: boolean;
  onSaveToPricing: (itemId: string) => Promise<void>;
  onUpdate: (itemId: string, patch: Partial<EditorLineItem>) => void;
  onRemove: (itemId: string) => void;
  onReorder: Dispatch<SetStateAction<EditorLineItem[]>>;
  totals: ReturnType<typeof calculateQuoteEditorTotals>;
}) {
  return (
        <DashboardSection
          className={cn(isAiGenerating && "ai-glow-section")}
          action={
            <Button
              type="button"
              variant="outline"
              onClick={onAddItem}
              disabled={isPending}
            >
              <Plus data-icon="inline-start" />
              Add item
            </Button>
          }
          contentClassName="flex flex-col gap-3"
          title="Line items"
        >
          {/* Quick actions toolbar */}
          {(canUseAiGenerator || pricingLibrary.length > 0) ? (
            <div className="flex flex-wrap items-center gap-2">
              {canUseAiGenerator ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={onGenerateWithAi}
                  disabled={aiGenerateDisabled}
                >
                  {isAiGenerating ? (
                    <>
                      <Spinner aria-hidden="true" data-icon="inline-start" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles data-icon="inline-start" />
                      Generate with AI
                    </>
                  )}
                </Button>
              ) : null}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" size="sm" variant="ghost" disabled={isPending}>
                    <FileText data-icon="inline-start" />
                    Library
                    <ChevronDown data-icon="inline-end" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem
                    onClick={onOpenTemplateLibrary}
                  >
                    Use template
                  </DropdownMenuItem>
                  {pricingLibrary.some((e) => e.kind !== "template") ? (
                    <DropdownMenuItem onClick={onOpenPricingLibrary}>
                      Insert saved pricing
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : null}

          {aiMissingInfo.length ? (
            <AiMissingInfoPanel
              clarificationMessage={aiClarificationMessage}
              missingInfo={aiMissingInfo}
            />
          ) : null}

          {itemsNeedingReview.length > 0 ? (
            <AiPricingReviewPanel
              itemCount={itemsNeedingReview.length}
              items={itemsNeedingReview}
            />
          ) : null}

          <QuoteLineItemsReorderGroup
            items={items}
            onReorder={onReorder}
          >
            {items.map((item, index) => {
              const unitPriceInCents = parseCurrencyInputToCents(item.unitPrice);
              const quantity = Number.parseInt(item.quantity.trim(), 10);
              const safeQuantity =
                Number.isFinite(quantity) && quantity > 0 ? quantity : 0;

              return (
                <LineItemCard
                  key={item.id}
                  item={item}
                  index={index}
                  currency={currency}
                  unitPriceInCents={unitPriceInCents}
                  safeQuantity={safeQuantity}
                  isPending={isPending}
                  canRemove={canRemoveItems}
                  canSaveToPricing={canSaveToPricing}
                  onSaveToPricing={onSaveToPricing}
                  onUpdate={onUpdate}
                  onRemove={onRemove}
                  formatMoney={formatQuoteMoney}
                />
              );
            })}
          </QuoteLineItemsReorderGroup>

          {/* Totals summary */}
          <div className="mt-2 flex flex-col gap-2.5 border-t border-border/60 pt-4">
            <TotalsRow
              label="Subtotal"
              value={formatQuoteMoney(totals.subtotalInCents, currency)}
            />
            {totals.discountInCents > 0 ? (
              <TotalsRow
                label="Discount"
                value={`-${formatQuoteMoney(totals.discountInCents, currency)}`}
              />
            ) : null}
            {totals.taxInCents > 0 ? (
              <TotalsRow
                label="Tax"
                value={formatQuoteMoney(totals.taxInCents, currency)}
              />
            ) : null}
            <Separator />
            <TotalsRow
              label="Total"
              value={formatQuoteMoney(totals.totalInCents, currency)}
              strong
            />
          </div>
        </DashboardSection>
  );
}
