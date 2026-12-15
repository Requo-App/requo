/** Admin quote history sections: version history and revision requests. */

import {
  DashboardDetailFeed,
  DashboardDetailFeedItem,
  DashboardSection,
} from "@/components/shared/dashboard-layout";
import { Badge } from "@/components/ui/badge";
import {
  formatAdminMoney,
} from "@/features/admin/components/product/admin-product-format";
import type {
  AdminQuoteRevisionRequest,
  AdminQuoteVersion,
} from "@/features/admin/types";

import { formatDateTime } from "./admin-quote-detail-format";

export function AdminQuoteVersionsSection({
  versions,
}: {
  versions: AdminQuoteVersion[];
}) {
  return (
    <DashboardSection
      description="Prior revisions, newest first. Item snapshots are omitted to keep this view light."
      title={`Versions (${versions.length})`}
    >
      {versions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No prior versions — this is the original.
        </p>
      ) : (
        <DashboardDetailFeed>
          {versions.map((version) => (
            <DashboardDetailFeedItem
              key={version.id}
              meta={
                <>
                  <span>
                    {formatAdminMoney(version.totalInCents, version.currency)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDateTime(version.createdAt)}</span>
                </>
              }
              title={`Version ${version.version} — ${version.title}`}
            />
          ))}
        </DashboardDetailFeed>
      )}
    </DashboardSection>
  );
}

export function AdminQuoteRevisionRequestsSection({
  revisionRequests,
}: {
  revisionRequests: AdminQuoteRevisionRequest[];
}) {
  return (
    <DashboardSection
      description="Customer revision requests, newest first."
      title={`Revision requests (${revisionRequests.length})`}
    >
      {revisionRequests.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No revision requests.
        </p>
      ) : (
        <DashboardDetailFeed>
          {revisionRequests.map((request) => (
            <DashboardDetailFeedItem
              key={request.id}
              meta={
                <>
                  <Badge variant="outline">{request.status}</Badge>
                  <span aria-hidden="true">·</span>
                  <span>Version {request.version}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDateTime(request.createdAt)}</span>
                  {request.resolvedAt ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Resolved {formatDateTime(request.resolvedAt)}</span>
                    </>
                  ) : null}
                </>
              }
              title={request.message || "Revision requested"}
              titleLines={2}
            />
          ))}
        </DashboardDetailFeed>
      )}
    </DashboardSection>
  );
}
