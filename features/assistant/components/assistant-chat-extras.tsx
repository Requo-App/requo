"use client";

import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ChatStatusLine } from "@/components/shared/chat/chat-status-line";
import { UpgradePrompt } from "@/features/entitlements/components/upgrade-prompt";
import type { PlanTier } from "@/lib/plans/plans";

import { friendlyAssistantError } from "./assistant-chat-utils";

/** Transcript extras below the turns: status line, plan-limit prompt, retryable error. */
export function AssistantChatExtras({
  statusLabel,
  limitMessage,
  plan,
  userId,
  businessId,
  businessSlug,
  errorMessage,
  onRetry,
}: {
  statusLabel: string | null;
  limitMessage: string | null;
  plan: PlanTier;
  userId: string;
  businessId: string;
  businessSlug: string;
  errorMessage: string | null;
  onRetry: () => void;
}) {
  return (
    <>
            {statusLabel ? <ChatStatusLine label={statusLabel} /> : null}

            {limitMessage ? (
              <UpgradePrompt
                description={limitMessage}
                plan={plan}
                size="md"
                upgradeAction={{
                  userId,
                  businessId,
                  businessSlug,
                  currentPlan: plan,
                }}
                variant="card"
              />
            ) : null}

            {errorMessage ? (
              <div className="flex items-center gap-2 text-sm text-destructive-ink" role="alert">
                <p>{friendlyAssistantError(errorMessage)}</p>
                <Button
                  aria-label="Retry response"
                  onClick={onRetry}
                  size="icon-xs"
                  type="button"
                  variant="ghost"
                >
                  <RotateCcw />
                </Button>
              </div>
            ) : null}
    </>
  );
}
