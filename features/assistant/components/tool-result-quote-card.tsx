"use client";

/** Quote list tool-result card. */

import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  FileText,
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
  formatCurrency,
  formatRelativeDate,
  QuoteStatusBadge,
} from "./tool-result-shared";
interface QuoteRow {
  id: string;
  quoteNumber?: string | null;
  customerName: string;
  customerEmail: string;
  status: string;
  total?: number | null;
  currency?: string | null;
  sentAt?: string | Date | null;
  createdAt: string | Date;
}

export interface QuoteListResult extends BaseToolResult {
  type: "quote_list";
  data: {
    results: QuoteRow[];
    total: number;
    totalValue: number;
    /** The currency the totals are in. */
    currency: string;
    hasMore: boolean;
  };
}

interface QuoteListCardProps {
  result: QuoteListResult;
  businessSlug: string;
}

export function QuoteListCard({ result, businessSlug }: QuoteListCardProps) {
  const { results, total, totalValue, currency, hasMore } = result.data;

  if (results.length === 0) {
    return (
      <Card size="sm" className="tool-result-card">
        <CardHeader>
          <div className="flex items-center gap-2">
            <FileText className="size-4 text-muted-foreground" />
            <CardTitle className="text-base">{result.summary}</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No quotes found.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card size="sm" className="tool-result-card">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="size-4 shrink-0 text-muted-foreground" />
            <CardTitle className="text-base truncate">{result.summary}</CardTitle>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {totalValue > 0 && (
              <span className="text-sm font-semibold text-foreground">
                {formatCurrency(totalValue, currency)}
              </span>
            )}
            <span className="meta-label">{total} total</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <ul className="divide-y divide-border/60" role="list">
          {results.map((quote) => (
            <li key={quote.id} className="group">
              <Link
                href={`/${businessSlug}/quotes/${quote.id}`}
                className="flex items-start gap-3 py-3 hover:bg-accent/50 -mx-4 px-4 sm:-mx-6 sm:px-6 rounded-none transition-colors first-of-type:rounded-t-none last-of-type:rounded-b-lg"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground truncate">
                      {quote.customerName}
                    </span>
                    {quote.quoteNumber && (
                      <span className="font-mono text-xs text-muted-foreground">
                        #{quote.quoteNumber}
                      </span>
                    )}
                    <QuoteStatusBadge status={quote.status} />
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    <span className="text-xs text-muted-foreground truncate">
                      {quote.customerEmail}
                    </span>
                    {quote.total != null && (
                      <span className="text-xs font-medium text-foreground">
                        {formatCurrency(quote.total, quote.currency ?? "USD")}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {formatRelativeDate(quote.sentAt ?? quote.createdAt)}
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
              href={`/${businessSlug}/quotes`}
              className="flex items-center gap-1.5 text-sm text-primary-ink hover:underline underline-offset-4"
            >
              View all {total} quotes
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// StatsSummaryCard
// ---------------------------------------------------------------------------

