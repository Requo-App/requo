"use client";

/** Customer list tool-result card. */

import Link from "next/link";
import {
  ArrowRight,
  FileText,
  Inbox,
  Users,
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

interface CustomerRow {
  email: string;
  name?: string | null;
  inquiryCount?: number;
  quoteCount?: number;
  acceptedQuoteCount?: number;
}

export interface CustomerListResult extends BaseToolResult {
  type: "customer_list";
  data: {
    results: CustomerRow[];
    total: number;
    hasMore: boolean;
  };
}

interface CustomerListCardProps {
  result: CustomerListResult;
  businessSlug: string;
}

export function CustomerListCard({ result, businessSlug }: CustomerListCardProps) {
  const { results, total } = result.data;

  if (results.length === 0) {
    return (
      <Card size="sm" className="tool-result-card">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Users className="size-4 text-muted-foreground" />
            <CardTitle className="text-base">{result.summary}</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No customers found.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card size="sm" className="tool-result-card">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="size-4 shrink-0 text-muted-foreground" />
            <CardTitle className="text-base truncate">{result.summary}</CardTitle>
          </div>
          <span className="meta-label shrink-0">{total} total</span>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <ul className="divide-y divide-border/60" role="list">
          {results.map((customer) => (
            <li key={customer.email} className="py-2.5">
              <div className="flex items-center gap-3">
                <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground uppercase">
                  {(customer.name ?? customer.email).charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  {customer.name && (
                    <p className="text-sm font-medium text-foreground truncate">
                      {customer.name}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground truncate">
                    {customer.email}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {customer.inquiryCount != null && (
                    <span
                      className="flex items-center gap-1 text-xs text-muted-foreground"
                      title={`${customer.inquiryCount} inquiries`}
                    >
                      <Inbox className="size-3" />
                      {customer.inquiryCount}
                    </span>
                  )}
                  {customer.quoteCount != null && (
                    <span
                      className="flex items-center gap-1 text-xs text-muted-foreground"
                      title={`${customer.quoteCount} quotes`}
                    >
                      <FileText className="size-3" />
                      {customer.quoteCount}
                    </span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
        {result.data.hasMore && (
          <div className="pt-3 border-t border-border/60 mt-1">
            <Link
              href={`/${businessSlug}/inquiries`}
              className="flex items-center gap-1.5 text-sm text-primary-ink hover:underline underline-offset-4"
            >
              View all customers
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Action result cards (write operations)
// ---------------------------------------------------------------------------

