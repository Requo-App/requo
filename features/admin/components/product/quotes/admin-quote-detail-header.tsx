/** Admin quote detail header section. */

import {
  DashboardDetailHeader,
} from "@/components/shared/dashboard-layout";
import {
  formatAdminMoney,
} from "@/features/admin/components/product/admin-product-format";
import type {
  AdminQuoteDetailCore,
} from "@/features/admin/types";
import { QuoteStatusBadge } from "@/features/quotes/components/quote-status-badge";

import { formatDate } from "./admin-quote-detail-format";

/**
 * Read-only admin detail view for a quote.
 *
 * Leads with the delivery question — `sentAt`, view/response timestamps,
 * and the matching `email_outbox` rows — because that is the operational
 * question support asks first. Then amounts, line items, version history,
 * and revision requests. Passive inspection only, no actions. Field
 * clusters use flat `dl` rows and rosters use `DashboardDetailFeed` —
 * the same composition as the business detail view.
 *
 * The route pages stream each section behind its own Suspense boundary
 * instead of rendering one composed panel.
 */
export function AdminQuoteHeaderSection({
  detail,
}: {
  detail: AdminQuoteDetailCore;
}) {
  return (
    <DashboardDetailHeader
      description={detail.title}
      meta={
        <>
          <QuoteStatusBadge status={detail.status} />
          <span className="text-xs text-muted-foreground">
            {formatAdminMoney(detail.totalInCents, detail.currency)} ·{" "}
            {detail.business.name} ·{" "}
            {detail.sentAt ? `Sent ${formatDate(detail.sentAt)}` : "Not sent"}
          </span>
        </>
      }
      title={detail.quoteNumber}
    />
  );
}
