"use client";

/** Action-success, error, and confirmation-required tool-result cards. */

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  Mail,
  XCircle,
  AlertTriangle,
} from "lucide-react";

import {
  Card,
  CardContent,
} from "@/components/ui/card";
import type {
  BaseToolResult,
  ConfirmationRequiredResult,
  ErrorResult,
} from "@/features/assistant/types";

export interface ActionSuccessResult extends BaseToolResult {
  type:
    | "inquiry_created"
    | "quote_created"
    | "inquiry_updated"
    | "quote_sent"
    | "follow_up_scheduled";
  data: {
    id?: string;
    resourceType?: string;
    details?: Record<string, unknown>;
  };
}

const ACTION_ICONS: Record<ActionSuccessResult["type"], React.ElementType> = {
  inquiry_created: Inbox,
  quote_created: FileText,
  inquiry_updated: CheckCircle2,
  quote_sent: Mail,
  follow_up_scheduled: Clock,
};

interface ActionSuccessCardProps {
  result: ActionSuccessResult;
  businessSlug: string;
}

export function ActionSuccessCard({ result, businessSlug }: ActionSuccessCardProps) {
  const Icon = ACTION_ICONS[result.type] ?? CheckCircle2;

  const linkHref =
    result.data.id && result.type === "inquiry_created"
      ? `/${businessSlug}/inquiries/${result.data.id}`
      : result.data.id && result.type === "quote_created"
        ? `/${businessSlug}/quotes/${result.data.id}`
        : result.data.id && result.type === "quote_sent"
          ? `/${businessSlug}/quotes/${result.data.id}`
          : null;

  return (
    <Card size="sm" className="tool-result-card border-success/25 bg-success/10">
      <CardContent className="py-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-success/15">
            <Icon className="size-3.5 text-success-ink" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">{result.summary}</p>
            {linkHref && (
              <Link
                href={linkHref}
                className="mt-1 flex items-center gap-1 text-xs text-primary-ink hover:underline underline-offset-4"
              >
                View record
                <ArrowRight className="size-3" />
              </Link>
            )}
          </div>
          <CheckCircle2 className="size-4 shrink-0 text-success-ink mt-0.5" />
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// ErrorCard
// ---------------------------------------------------------------------------

interface ErrorCardProps {
  result: ErrorResult;
}

export function ErrorCard({ result }: ErrorCardProps) {
  return (
    <Card size="sm" className="tool-result-card border-destructive/30 bg-destructive/5">
      <CardContent className="py-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-destructive/10">
            <XCircle className="size-3.5 text-destructive-ink" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">{result.summary}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{result.message}</p>
            {result.upgradeUrl && (
              <Link
                href={result.upgradeUrl}
                className="mt-1 flex items-center gap-1 text-xs text-primary-ink hover:underline underline-offset-4"
              >
                Upgrade your plan
                <ArrowRight className="size-3" />
              </Link>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// ConfirmationRequiredCard (inline preview before confirmation dialog)
// ---------------------------------------------------------------------------

interface ConfirmationRequiredCardProps {
  result: ConfirmationRequiredResult;
  onConfirm: (confirmationId: string) => void;
  onCancel: (confirmationId: string) => void;
}

export function ConfirmationRequiredCard({
  result,
  onConfirm,
  onCancel,
}: ConfirmationRequiredCardProps) {
  return (
    <Card
      size="sm"
      className="tool-result-card border-warning/25 bg-warning/10"
    >
      <CardContent className="py-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-warning/15">
            <AlertTriangle className="size-3.5 text-warning-ink" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">{result.summary}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {result.confirmationPrompt}
            </p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onConfirm(result.confirmationId)}
                className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background hover:bg-foreground/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => onCancel(result.confirmationId)}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

