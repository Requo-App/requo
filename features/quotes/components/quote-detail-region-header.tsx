/** Quote detail header feed actions region (send dialog context + header buttons). */

import { QuotePreviewButton } from "@/features/quotes/components/quote-preview-button";
import { SendQuoteDialog } from "@/features/quotes/components/send-quote-dialog";
import {
  getQuoteCustomerVisibleScopeForBusiness,
  getQuoteItemsForBusiness,
} from "@/features/quotes/queries";
import {
  toPublicQuoteView,
} from "@/features/quotes/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  buildSendDialogProps,
  resolveAutoFollowUpGate,
  type SendDialogContext,
} from "@/features/quotes/components/quote-detail-sections";

/* -------------------------------------------------------------------------- */
/*  Streaming regions                                                         */
/* -------------------------------------------------------------------------- */

export async function QuoteHeaderFeedActionsRegion(
  props: SendDialogContext & {
    businessContactEmail: string | null;
    openQuoteHref: string | null;
  },
) {
  const [items, gate, customerScope] = await Promise.all([
    getQuoteItemsForBusiness({ businessId: props.businessId, quoteId: props.quote.id }),
    resolveAutoFollowUpGate(props.businessId, props.businessPlan),
    getQuoteCustomerVisibleScopeForBusiness({
      businessId: props.businessId,
      quoteId: props.quote.id,
    }),
  ]);

  const isDraft = props.quote.status === "draft";
  const isAccepted = props.quote.status === "accepted";

  return (
    <>
      {isDraft ? (
        <SendQuoteDialog
          {...buildSendDialogProps({ ...props, ...gate, ...customerScope, items })}
          compactOnMobile
        />
      ) : null}
      <QuotePreviewButton
        variant={isDraft || isAccepted ? "outline" : "default"}
        quote={toPublicQuoteView({
          quote: props.quote,
          business: {
            id: props.businessId,
            name: props.businessName,
            slug: props.businessSlug,
            plan: props.businessPlan,
            logoStoragePath: props.businessLogoStoragePath,
          },
          businessContactEmail: props.businessContactEmail,
          token: props.quote.publicToken ?? "",
          publicViewedAt: props.quote.publicViewedAt,
          items,
          scopeBlocks: customerScope.scopeBlocks,
          paymentSchedule: customerScope.paymentSchedule,
        })}
        businessPlan={props.businessPlan}
        businessContactEmail={props.businessContactEmail}
        businessName={props.businessName}
        openQuoteHref={props.openQuoteHref}
      />
    </>
  );
}

/** Header-slot placeholder for the item-dependent header actions. */
export function QuoteHeaderActionsFallback() {
  return (
    <>
      <Skeleton className="h-9 w-full rounded-md sm:h-8 sm:w-36" />
      <Skeleton className="h-9 w-full rounded-md sm:h-8 sm:w-32" />
    </>
  );
}

