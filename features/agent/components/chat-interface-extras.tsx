"use client";

import type { RefObject } from "react";
import Link from "next/link";
import type { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import { RotateCcw } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ChatStatusLine } from "@/components/shared/chat/chat-status-line";
import { ProposedInquiryCard } from "@/features/agent/components/proposed-inquiry-card";

import { friendlyAgentError } from "./chat-interface-utils";
import type { useChatProposalActions } from "./use-chat-proposal";

type ProposalActions = ReturnType<typeof useChatProposalActions>;
type ChatHelpers = ReturnType<typeof useChat<UIMessage>>;

/** Transcript extras below the turns: proposal card, status line, notices, retryable error. */
export function ChatTranscriptExtras({
  stagedProposal,
  cardValues,
  approving,
  discarding,
  handleApprove,
  handleDiscard,
  setCardValues,
  proposalError,
  statusLabel,
  noticeText,
  error,
  fallbackFormHref,
  regenerate,
  tokenRef,
}: {
  stagedProposal: ProposalActions["stagedProposal"];
  cardValues: ProposalActions["cardValues"];
  approving: ProposalActions["approving"];
  discarding: ProposalActions["discarding"];
  handleApprove: ProposalActions["handleApprove"];
  handleDiscard: ProposalActions["handleDiscard"];
  setCardValues: ProposalActions["setCardValues"];
  proposalError: ProposalActions["proposalError"];
  statusLabel: string | null;
  noticeText: string | null;
  error: ChatHelpers["error"];
  fallbackFormHref?: string;
  regenerate: ChatHelpers["regenerate"];
  tokenRef: RefObject<string | null>;
}) {
  return (
    <>
            {stagedProposal && cardValues ? (
              <ProposedInquiryCard
                approving={approving}
                discarding={discarding}
                onApprove={() => void handleApprove()}
                onDiscard={() => void handleDiscard()}
                onValuesChange={setCardValues}
                proposal={stagedProposal}
                serverError={proposalError}
                values={cardValues}
              />
            ) : proposalError && !stagedProposal ? (
              <p className="text-sm text-destructive-ink" role="alert">
                {proposalError}
              </p>
            ) : null}

            {statusLabel ? <ChatStatusLine label={statusLabel} /> : null}

            {noticeText ? (
              <Alert variant="destructive">
                <AlertDescription>{noticeText}</AlertDescription>
              </Alert>
            ) : null}

            {error && !noticeText ? (
              <Alert variant="destructive">
                <AlertDescription>
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {friendlyAgentError(error.message || "")}
                    {fallbackFormHref ? (
                      <Link
                        className="underline underline-offset-4 hover:text-foreground"
                        href={fallbackFormHref}
                      >
                        Use the inquiry form
                      </Link>
                    ) : null}
                    <Button
                      aria-label="Retry response"
                      onClick={() =>
                        void regenerate({
                          // The session token travels with the retry. Without
                          // it the request had no token and the server
                          // answered 400, so the button could never work.
                          body: { sessionToken: tokenRef.current ?? "" },
                        })
                      }
                      size="icon-xs"
                      type="button"
                      variant="ghost"
                    >
                      <RotateCcw />
                    </Button>
                  </span>
                </AlertDescription>
              </Alert>
            ) : null}
    </>
  );
}
