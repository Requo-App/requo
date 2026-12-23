/** Quote scope-editor and preview regions. */

import {
  DashboardSection,
} from "@/components/shared/dashboard-layout";

import { saveQuoteScopeBlockAction, waiveQuoteScopeBlockAction } from "@/features/scope-blocks/actions";
import { QuoteScopeEditor } from "@/features/scope-blocks/components/quote-scope-editor";
import { listScopeBlocksForQuote } from "@/features/scope-blocks/queries";
import { resolveActiveScopeRecipe } from "@/features/scope-blocks/required-kinds";
import { QuotePreview } from "@/features/quotes/components/quote-preview";
import {
  getQuoteCustomerVisibleScopeForBusiness,
  getQuoteItemsForBusiness,
} from "@/features/quotes/queries";
import type {
  DashboardQuoteDetailCore,
} from "@/features/quotes/types";

export async function QuoteScopeEditorRegion({
  businessId,
  quoteId,
  businessType,
}: {
  businessId: string;
  quoteId: string;
  businessType: Parameters<typeof resolveActiveScopeRecipe>[0]["businessType"];
}) {
  const { requiredKinds } = await resolveActiveScopeRecipe({
    businessId,
    businessType,
  });

  if (requiredKinds.length === 0) return null;

  const blocks = await listScopeBlocksForQuote({ businessId, quoteId });
  const byKind = new Map(blocks.map((block) => [block.kind, block]));

  return (
    <DashboardSection
      description="Complete the business-required scope sections before sending this quote."
      title="Quote scope"
    >
      <div className="grid gap-3">
        {requiredKinds.map((kind) => (
          byKind.get(kind)?.state === "waived" ? (
            <section
              className="scroll-mt-24 rounded-xl border border-border/70 p-4"
              id={`quote-scope-${kind}`}
              key={kind}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">{kind.replaceAll("_", " ")}</h3>
                <p className="text-xs text-muted-foreground">Waived</p>
              </div>
              {byKind.get(kind)?.waiverReason ? (
                <p className="mt-2 text-sm leading-5 text-muted-foreground">
                  {byKind.get(kind)?.waiverReason}
                </p>
              ) : null}
            </section>
          ) : (
            <QuoteScopeEditor
              block={byKind.get(kind) ?? null}
              key={kind}
              kind={kind}
              saveAction={saveQuoteScopeBlockAction.bind(null, quoteId, kind)}
              waiveAction={waiveQuoteScopeBlockAction.bind(
                null,
                quoteId,
                byKind.get(kind)?.id ?? "",
              )}
            />
          )
        ))}
      </div>
    </DashboardSection>
  );
}

export async function QuotePreviewRegion({
  businessId,
  businessName,
  businessLogoStoragePath,
  businessSlug,
  quote,
}: {
  businessId: string;
  businessName: string;
  businessLogoStoragePath: string | null;
  businessSlug: string;
  quote: DashboardQuoteDetailCore;
}) {
  const items = await getQuoteItemsForBusiness({
    businessId,
    quoteId: quote.id,
  });
  const customerScope = await getQuoteCustomerVisibleScopeForBusiness({
    businessId,
    quoteId: quote.id,
  });

  return (
    <QuotePreview
      businessName={businessName}
      businessLogoStoragePath={businessLogoStoragePath}
      businessSlug={businessSlug}
      quoteNumber={quote.quoteNumber}
      title={quote.title}
      customerName={quote.customerName}
      customerEmail={quote.customerEmail}
      currency={quote.currency}
      validUntil={quote.validUntil}
      notes={quote.notes}
      terms={quote.terms}
      items={items}
      scopeBlocks={customerScope.scopeBlocks}
      paymentSchedule={customerScope.paymentSchedule}
      subtotalInCents={quote.subtotalInCents}
      discountInCents={quote.discountInCents}
      taxInCents={quote.taxInCents}
      taxLabel={quote.taxLabel}
      totalInCents={quote.totalInCents}
    />
  );
}

