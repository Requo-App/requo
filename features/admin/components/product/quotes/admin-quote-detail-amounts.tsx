/** Admin quote amounts section. */

import {
  DashboardSection,
} from "@/components/shared/dashboard-layout";
import {
  formatAdminMoney,
} from "@/features/admin/components/product/admin-product-format";
import type {
  AdminQuoteDetailCore,
} from "@/features/admin/types";

import { DetailRow } from "./admin-quote-detail-shared";

export function AdminQuoteAmountsSection({
  detail,
}: {
  detail: AdminQuoteDetailCore;
}) {
  return (
    <DashboardSection
      description={`Version ${detail.version} · valid until ${detail.validUntil}.`}
      title="Amounts"
    >
      <dl className="grid gap-5 sm:grid-cols-2">
        <DetailRow
          label="Subtotal"
          value={formatAdminMoney(detail.subtotalInCents, detail.currency)}
        />
        <DetailRow
          label="Discount"
          value={formatAdminMoney(detail.discountInCents, detail.currency)}
        />
        <DetailRow
          label="Tax"
          value={formatAdminMoney(detail.taxInCents, detail.currency)}
        />
        <DetailRow
          label="Total"
          value={formatAdminMoney(detail.totalInCents, detail.currency)}
        />
      </dl>
      {detail.notes || detail.terms ? (
        <div className="mt-5 flex min-w-0 flex-col gap-5">
          {detail.notes ? (
            <div className="min-w-0">
              <p className="meta-label">Customer notes</p>
              <p className="mt-1 text-sm leading-6 text-foreground whitespace-pre-wrap break-words">
                {detail.notes}
              </p>
            </div>
          ) : null}
          {detail.terms ? (
            <div className="min-w-0">
              <p className="meta-label">Terms</p>
              <p className="mt-1 text-sm leading-6 text-foreground whitespace-pre-wrap break-words">
                {detail.terms}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
    </DashboardSection>
  );
}
