"use client";

import {
  Card,
  CardContent,
} from "@/components/ui/card";
import type {
  BaseToolResult,
  ConfirmationRequiredResult,
  ErrorResult,
} from "@/features/assistant/types";

import { InquiryListCard } from "./tool-result-inquiry-card";
import { QuoteListCard } from "./tool-result-quote-card";
import { StatsSummaryCard, ChartDataCard } from "./tool-result-stats-cards";
import { KnowledgeResultsCard } from "./tool-result-knowledge-card";
import { CustomerListCard } from "./tool-result-customer-card";
import {
  ActionSuccessCard,
  ConfirmationRequiredCard,
  ErrorCard,
  type ActionSuccessResult,
} from "./tool-result-action-cards";
import type { CustomerListResult } from "./tool-result-customer-card";
import type { InquiryListResult } from "./tool-result-inquiry-card";
import type { KnowledgeResultsResult } from "./tool-result-knowledge-card";
import type { QuoteListResult } from "./tool-result-quote-card";
import type {
  ChartDataResult,
  StatsSummaryResult,
} from "./tool-result-stats-cards";

// ---------------------------------------------------------------------------
// ToolResultRenderer — picks the right card from a BaseToolResult
// ---------------------------------------------------------------------------

interface ToolResultRendererProps {
  result: BaseToolResult;
  businessSlug: string;
  onConfirm?: (confirmationId: string) => void;
  onCancel?: (confirmationId: string) => void;
}

export function ToolResultRenderer({
  result,
  businessSlug,
  onConfirm,
  onCancel,
}: ToolResultRendererProps) {
  switch (result.type) {
    case "inquiry_list":
      return (
        <InquiryListCard
          result={result as InquiryListResult}
          businessSlug={businessSlug}
        />
      );
    case "quote_list":
      return (
        <QuoteListCard
          result={result as QuoteListResult}
          businessSlug={businessSlug}
        />
      );
    case "stats_summary":
      return <StatsSummaryCard result={result as StatsSummaryResult} />;
    case "chart_data":
      return <ChartDataCard result={result as ChartDataResult} />;
    case "knowledge_results":
      return <KnowledgeResultsCard result={result as KnowledgeResultsResult} />;
    case "customer_list":
      return (
        <CustomerListCard
          result={result as CustomerListResult}
          businessSlug={businessSlug}
        />
      );
    case "inquiry_created":
    case "quote_created":
    case "inquiry_updated":
    case "quote_sent":
    case "follow_up_scheduled":
      return (
        <ActionSuccessCard
          result={result as ActionSuccessResult}
          businessSlug={businessSlug}
        />
      );
    case "error":
      return <ErrorCard result={result as ErrorResult} />;
    case "confirmation_required":
      return (
        <ConfirmationRequiredCard
          result={result as ConfirmationRequiredResult}
          onConfirm={onConfirm ?? (() => {})}
          onCancel={onCancel ?? (() => {})}
        />
      );
    default:
      return (
        <Card size="sm" className="tool-result-card">
          <CardContent className="py-3">
            <p className="text-sm text-muted-foreground">{result.summary}</p>
          </CardContent>
        </Card>
      );
  }
}

export { InquiryListCard } from "./tool-result-inquiry-card";
export { QuoteListCard } from "./tool-result-quote-card";
export { ChartDataCard, StatsSummaryCard } from "./tool-result-stats-cards";
export { KnowledgeResultsCard } from "./tool-result-knowledge-card";
export { CustomerListCard } from "./tool-result-customer-card";
export {
  ActionSuccessCard,
  ConfirmationRequiredCard,
  ErrorCard,
} from "./tool-result-action-cards";
