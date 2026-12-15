"use client";

/** Inquiry list tool-result card. */

import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  Inbox,
  Sparkles,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  BaseToolResult,
} from "@/features/assistant/types";

import {
  formatRelativeDate,
  InquiryStatusBadge,
} from "./tool-result-shared";
interface InquiryRow {
  id: string;
  customerName: string;
  customerEmail: string;
  status: string;
  serviceName?: string | null;
  serviceSlug?: string | null;
  source?: string | null;
  aiAssisted?: boolean | null;
  createdAt: string | Date;
}

export interface InquiryListResult extends BaseToolResult {
  type: "inquiry_list";
  data: {
    results: InquiryRow[];
    total: number;
    hasMore: boolean;
  };
}

interface InquiryListCardProps {
  result: InquiryListResult;
  businessSlug: string;
}

export function InquiryListCard({ result, businessSlug }: InquiryListCardProps) {
  const { results, total, hasMore } = result.data;

  if (results.length === 0) {
    return (
      <Card size="sm" className="tool-result-card">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Inbox className="size-4 text-muted-foreground" />
            <CardTitle className="text-base">{result.summary}</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No inquiries found.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card size="sm" className="tool-result-card">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Inbox className="size-4 shrink-0 text-muted-foreground" />
            <CardTitle className="text-base truncate">{result.summary}</CardTitle>
          </div>
          <span className="meta-label shrink-0">{total} total</span>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <ul className="divide-y divide-border/60" role="list">
          {results.map((inquiry) => (
            <li key={inquiry.id} className="group">
              <Link
                href={`/${businessSlug}/inquiries/${inquiry.id}`}
                className="flex items-start gap-3 py-3 hover:bg-accent/50 -mx-4 px-4 sm:-mx-6 sm:px-6 rounded-none transition-colors first-of-type:rounded-t-none last-of-type:rounded-b-lg"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground truncate">
                      {inquiry.customerName}
                    </span>
                    <InquiryStatusBadge status={inquiry.status} />
                    {inquiry.aiAssisted && (
                      <Sparkles
                        className="size-3 text-primary-ink shrink-0"
                        aria-label="AI assisted"
                      />
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    <span className="text-xs text-muted-foreground truncate">
                      {inquiry.customerEmail}
                    </span>
                    {inquiry.serviceName && (
                      <span className="text-xs text-muted-foreground">
                        {inquiry.serviceName}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {formatRelativeDate(inquiry.createdAt)}
                    </span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground/50 shrink-0 mt-0.5 group-hover:text-muted-foreground transition-colors" />
              </Link>
            </li>
          ))}
        </ul>
        {hasMore && (
          <div className="pt-3 border-t border-border/60 mt-1">
            <Link
              href={`/${businessSlug}/inquiries`}
              className="flex items-center gap-1.5 text-sm text-primary-ink hover:underline underline-offset-4"
            >
              View all {total} inquiries
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// QuoteListCard
// ---------------------------------------------------------------------------
