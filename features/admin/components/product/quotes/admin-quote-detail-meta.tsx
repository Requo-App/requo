/** Admin quote meta sidebar section. */
import Link from "next/link";

import {
  DashboardSection,
  DashboardSidebarStack,
} from "@/components/shared/dashboard-layout";
import { Button } from "@/components/ui/button";
import {
  getAdminBusinessDetailPath,
  getAdminInquiryDetailPath,
} from "@/features/admin/navigation";
import type {
  AdminQuoteDetailCore,
} from "@/features/admin/types";
import { InquiryStatusBadge } from "@/features/inquiries/components/inquiry-status-badge";

import { formatDateTime } from "./admin-quote-detail-format";
import { DetailRow } from "./admin-quote-detail-shared";

export function AdminQuoteMetaSidebar({
  detail,
}: {
  detail: AdminQuoteDetailCore;
}) {
  return (
    <DashboardSidebarStack>
      <DashboardSection title="Customer">
        <dl className="flex flex-col gap-5">
          <DetailRow label="Name" value={detail.customerName} />
          <DetailRow label="Email" value={detail.customerEmail || "—"} />
          <DetailRow
            label="Contact"
            value={`${detail.customerContactMethod || "—"}${detail.customerContactHandle ? ` · ${detail.customerContactHandle}` : ""}`}
          />
          {detail.acceptedAt ? (
            <DetailRow
              label="Accepted"
              value={formatDateTime(detail.acceptedAt)}
            />
          ) : null}
        </dl>
      </DashboardSection>

      <DashboardSection title="Source inquiry">
        {detail.linkedInquiry ? (
          <div className="flex min-w-0 flex-col gap-4">
            <div className="min-w-0">
              <p className="meta-label">Subject</p>
              <p className="mt-1 truncate text-sm text-foreground">
                {detail.linkedInquiry.subject?.trim() || "—"}
              </p>
            </div>
            <div>
              <InquiryStatusBadge status={detail.linkedInquiry.status} />
            </div>
            <div>
              <Button asChild size="sm" variant="outline">
                <Link
                  href={getAdminInquiryDetailPath(detail.linkedInquiry.id)}
                  prefetch={true}
                >
                  Open inquiry
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No linked inquiry — this quote was created manually.
          </p>
        )}
      </DashboardSection>

      <DashboardSection title="Business">
        <dl className="flex flex-col gap-5">
          <DetailRow label="Name" value={detail.business.name} />
        </dl>
        <Button asChild className="mt-5" size="sm" variant="outline">
          <Link
            href={getAdminBusinessDetailPath(detail.businessId)}
            prefetch={true}
          >
            Open business
          </Link>
        </Button>
      </DashboardSection>
    </DashboardSidebarStack>
  );
}
