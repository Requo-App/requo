/** Admin quote delivery section: sent/view/response timestamps and email rows. */

import {
  DashboardDetailFeed,
  DashboardDetailFeedItem,
  DashboardSection,
} from "@/components/shared/dashboard-layout";
import { AdminEmailStatusBadge } from "@/features/admin/components/primitives/admin-status-badges";
import {
  getQuoteDeliverySummary,
} from "@/features/admin/components/product/admin-product-format";
import type {
  AdminQuoteDetailCore,
  AdminQuoteEmail,
} from "@/features/admin/types";

import { describeAutoFollowUp, formatDateTime } from "./admin-quote-detail-format";
import { DetailRow } from "./admin-quote-detail-shared";

export function AdminQuoteDeliverySection({
  detail,
  emails,
}: {
  detail: AdminQuoteDetailCore;
  emails: AdminQuoteEmail[];
}) {
  return (
    <DashboardSection
      description="Whether this quote actually reached the customer."
      title="Delivery"
    >
      <p className="text-sm font-medium text-foreground">
        {getQuoteDeliverySummary(detail.sentAt, emails)}
      </p>
      <dl className="mt-5 grid gap-5 sm:grid-cols-3">
        <DetailRow
          label="Sent at"
          value={detail.sentAt ? formatDateTime(detail.sentAt) : "—"}
        />
        <DetailRow
          label="First viewed"
          value={
            detail.publicViewedAt
              ? formatDateTime(detail.publicViewedAt)
              : "—"
          }
        />
        <DetailRow
          label="Customer responded"
          value={
            detail.customerRespondedAt
              ? formatDateTime(detail.customerRespondedAt)
              : "—"
          }
        />
      </dl>
      {detail.customerResponseMessage ? (
        <div className="mt-5 min-w-0">
          <p className="meta-label">Response message</p>
          <p className="mt-1 text-sm leading-6 text-foreground whitespace-pre-wrap break-words">
            {detail.customerResponseMessage}
          </p>
        </div>
      ) : null}
      <div className="mt-5">
        <h3 className="meta-label">Auto follow-up</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {describeAutoFollowUp(detail)}
        </p>
      </div>
      <div className="mt-5">
        <h3 className="meta-label">Delivery emails</h3>
        {emails.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">
            No delivery emails on record for this quote.
          </p>
        ) : (
          <DashboardDetailFeed className="mt-3">
            {emails.map((email) => (
              <DashboardDetailFeedItem
                key={email.id}
                meta={
                  <>
                    <AdminEmailStatusBadge status={email.status} />
                    {email.provider ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{email.provider}</span>
                      </>
                    ) : null}
                    <span aria-hidden="true">·</span>
                    <span>
                      {email.sentAt
                        ? `Sent ${formatDateTime(email.sentAt)}`
                        : `Recorded ${formatDateTime(email.createdAt)}`}
                    </span>
                    {email.attempts > 1 ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{email.attempts} attempts</span>
                      </>
                    ) : null}
                  </>
                }
                title={email.subject}
              />
            ))}
          </DashboardDetailFeed>
        )}
      </div>
    </DashboardSection>
  );
}
