"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";

import {
  AttachmentChips,
  AttachmentPickerButton,
} from "@/components/shared/chat/chat-attachment-picker";
import { readFilesAsDataAttachments } from "@/components/shared/chat/attachment-text";
import { useChatScroll } from "@/components/shared/chat/use-chat-scroll";
import { MadeWithRequo } from "@/components/shared/made-with-requo";
import { createAgentSessionAction } from "@/features/agent/actions-session";

import {
  cleanProposalForSend,
  findActiveTool,
  isSessionGone,
  sessionKey,
  toolLabel,
  toTurns,
} from "./chat-interface-utils";
import { ReplyTurn, VisitorTurn } from "./chat-interface-turns";
import { ChatHeader } from "./chat-interface-header";
import { ChatEmptyState } from "./chat-interface-empty";
import { ChatComposerFooter } from "./chat-interface-footer";
import { ChatTranscriptExtras } from "./chat-interface-extras";
import { useChatProposalActions } from "./use-chat-proposal";
import { useRestoreAgentTranscript } from "./use-restore-transcript";

type ChatInterfaceProps = {
  businessSlug: string;
  businessName: string;
  /** Public logo URL; falls back to the business initials. */
  businessLogoUrl?: string | null;
  /** Show the "Made with Requo" watermark (false when the plan removed it). */
  showWatermark?: boolean;
  /** Link to the traditional inquiry form as a fallback capture path. */
  fallbackFormHref?: string;
  /** Starter prompts derived from what the business actually offers. */
  recommendations?: string[];
};

// ---------------------------------------------------------------------------
// Surface
// ---------------------------------------------------------------------------

/**
 * The public chat surface at `/b/[slug]/chat`.
 *
 * The visitor lands on a centred greeting and composer; the first send mints
 * the session (so a visitor who never types leaves nothing behind) and pins
 * the composer over the bottom of the transcript so only the input box covers
 * messages. The conversation token lives in `sessionStorage`, so a reload
 * restores the visitor's own transcript — and only theirs (see ADR 004).
 */
export function ChatInterface({
  businessSlug,
  businessName,
  businessLogoUrl,
  showWatermark = false,
  fallbackFormHref,
  recommendations = [],
}: ChatInterfaceProps) {
  const [input, setInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [minting, setMinting] = useState(false);
  // Selected files ride the next send only — never stored, never re-sent.
  const [files, setFiles] = useState<File[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const scrollRef = useRef<(() => void) | null>(null);

  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/ai/agent/chat" }),
    [],
  );

  const {
    messages,
    sendMessage,
    regenerate,
    setMessages,
    status,
    error,
    clearError,
    stop,
  } = useChat<UIMessage>({ id: "agent-chat", transport });

  const isLoading = status === "submitted" || status === "streaming";
  const turns = useMemo(() => toTurns(messages), [messages]);
  const activeTool = useMemo(
    () => (isLoading ? findActiveTool(messages) : null),
    [isLoading, messages],
  );
  const isEmpty = turns.length === 0 && !isLoading && !minting;
  const lastTurn = turns[turns.length - 1];
  const streamingText =
    isLoading && lastTurn?.kind === "assistant" && lastTurn.text.length > 0;
  const statusLabel = minting
    ? "Starting conversation"
    : !isLoading
      ? null
      : activeTool
        ? toolLabel(activeTool)
        : streamingText
          ? null
          : "Typing";

  
  const {
    approving,
    cardValues,
    clearProposal,
    clearProposalOnExpiry,
    discarding,
    handleApprove,
    handleDiscard,
    proposalError,
    restoreProposal,
    setCardValues,
    stagedProposal,
  } = useChatProposalActions({
    messages,
    scrollToLatestSmooth: () => scrollRef.current?.(),
    tokenRef,
  });

  const transcriptKey = useMemo(() => {
    const lastText = lastTurn?.text.length ?? 0;
    return `${turns.length}:${lastText}:${statusLabel ?? ""}:${messages.length}:${stagedProposal?.id ?? ""}`;
  }, [turns.length, lastTurn, statusLabel, messages.length, stagedProposal?.id]);

  const { containerRef, detached, scrollToLatestSmooth, jumpToLatest } =
    useChatScroll({
      contentKey: transcriptKey,
      streaming: isLoading,
    });
  useEffect(() => {
    scrollRef.current = scrollToLatestSmooth;
  }, [scrollToLatestSmooth]);

  /** Drop a token the server no longer accepts; the next send mints a fresh one. */
  const forgetSession = useCallback(() => {
    tokenRef.current = null;
    try {
      sessionStorage.removeItem(sessionKey(businessSlug));
    } catch {
      // Private-mode storage failures are not worth surfacing.
    }
    setMessages([]);
  }, [businessSlug, setMessages]);

  /** Start over without a reload: clear the local transcript so the next send mints a fresh session. */
  const handleNewChat = useCallback(() => {
    stop();
    tokenRef.current = null;
    try {
      sessionStorage.removeItem(sessionKey(businessSlug));
    } catch {
      // Private-mode storage failures are not worth surfacing.
    }
    setMessages([]);
    clearProposal();
    setNotice(null);
    setFiles([]);
    setAttachError(null);
    clearError();
    setInput("");
  }, [businessSlug, clearError, clearProposal, setMessages, stop]);

  useRestoreAgentTranscript({
    businessSlug,
    forgetSession,
    onRestoreProposal: restoreProposal,
    setMessages,
    tokenRef,
  });

  // Derived, not stored: the message follows the chat error, and only the
  // token cleanup is a side effect.
  const sessionExpired = Boolean(error && isSessionGone(error.message));
  const noticeText =
    notice ??
    (sessionExpired
      ? "That conversation expired. Send a message to start a new one."
      : null);

  useEffect(() => {
    if (!sessionExpired) return;
    forgetSession();
    // Syncing external session expiry into local card state.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset proposal UI when the server session expires.
    clearProposalOnExpiry();
  }, [sessionExpired, clearProposalOnExpiry, forgetSession]);

  /**
   * Send, minting the session first when this is the visitor's opening
   * message. If minting fails the text is handed back to the composer so
   * nothing the visitor typed is lost.
   *
   * Card edits ride along on the existing chat request body: every send
   * persists the current card values before the model runs.
   */
  const handleSend = useCallback(
    async (text: string) => {
      if (isLoading || minting) return;
      const attached = files;
      setInput("");
      setFiles([]);
      setAttachError(null);
      setNotice(null);
      clearError();

      // Read at send time so edits typed into the card survive the next chat
      // message instead of being clobbered by it.
      const ridingValues =
        stagedProposal?.status === "pending" && cardValues
          ? cleanProposalForSend(cardValues)
          : undefined;

      if (!tokenRef.current) {
        setMinting(true);
        const result = await createAgentSessionAction({
          businessSlug,
          metadata: {
            userAgent:
              typeof navigator !== "undefined" ? navigator.userAgent : undefined,
          },
        });
        setMinting(false);

        if (!result.success) {
          setNotice(
            result.error ?? "Unable to start a conversation. Please try again.",
          );
          setInput(text);
          return;
        }

        tokenRef.current = result.sessionToken;
        try {
          sessionStorage.setItem(sessionKey(businessSlug), result.sessionToken);
        } catch {
          // Without storage the conversation still works for this page view.
        }
      }

      // The token is read here rather than captured in the transport, so the
      // one minted just above is attached to this very first send.
      const baseBody = {
        sessionToken: tokenRef.current,
        ...(ridingValues ? { proposedInquiryValues: ridingValues } : {}),
      };
      if (attached.length === 0) {
        void sendMessage({ text }, { body: baseBody });
      } else {
        // Files travel as data URLs in the JSON body (never as message
        // parts), so history never re-sends bytes. The server parses them
        // for this turn only.
        try {
          const attachments = await readFilesAsDataAttachments(attached);
          void sendMessage({ text }, { body: { ...baseBody, attachments } });
        } catch {
          setNotice("Couldn't read those files. Please try again.");
          setInput(text);
          return;
        }
      }
      scrollToLatestSmooth();
    },
    [
      businessSlug,
      cardValues,
      clearError,
      files,
      isLoading,
      minting,
      scrollToLatestSmooth,
      sendMessage,
      stagedProposal,
    ],
  );

  const composerActions = (
    <AttachmentPickerButton
      disabled={isLoading || minting}
      maxFiles={1}
      onError={setAttachError}
      onPick={(picked) => setFiles((current) => [...current, ...picked])}
      selectedCount={files.length}
    />
  );
  const composerChips = (
    <>
      <AttachmentChips
        files={files}
        onRemove={(index) =>
          setFiles((current) => current.filter((_, i) => i !== index))
        }
      />
      {attachError ? (
        <p className="px-4 pt-1.5 text-xs text-destructive-ink" role="alert">
          {attachError}
        </p>
      ) : null}
    </>
  );

  return (
    <div className="flex h-svh flex-col overflow-hidden bg-background">
      <ChatHeader
        businessLogoUrl={businessLogoUrl}
        businessName={businessName}
        fallbackFormHref={fallbackFormHref}
        handleNewChat={handleNewChat}
        isEmpty={isEmpty}
      />
      {/* Transcript fills the pane; the composer overlays the bottom so only
          the input box covers messages. */}
      <div
        className="chat-stage min-h-0 flex-1"
        data-conversation={isEmpty ? "empty" : "active"}
      >
        <div
          aria-atomic="false"
          aria-label="Conversation"
          aria-live="polite"
          className="chat-stage-transcript ai-chat-scrollbar px-4 sm:px-6"
          ref={containerRef}
        >
          <div className="chat-stage-transcript-inner mx-auto flex w-full max-w-3xl flex-1 flex-col gap-7 pt-6 pb-2">
            {isEmpty ? (
              <ChatEmptyState
                businessLogoUrl={businessLogoUrl}
                businessName={businessName}
                composerActions={composerActions}
                composerChips={composerChips}
                fallbackFormHref={fallbackFormHref}
                handleSend={handleSend}
                input={input}
                isLoading={isLoading}
                minting={minting}
                recommendations={recommendations}
                setInput={setInput}
                stop={stop}
              />
            ) : null}

            {turns.map((turn) =>
              turn.kind === "user" ? (
                <VisitorTurn key={turn.id} text={turn.text} />
              ) : (
                <ReplyTurn
                  key={turn.id}
                  streaming={isLoading && turn === lastTurn}
                  text={turn.text}
                />
              ),
            )}

            <ChatTranscriptExtras
              approving={approving}
              cardValues={cardValues}
              discarding={discarding}
              error={error}
              fallbackFormHref={fallbackFormHref}
              handleApprove={handleApprove}
              handleDiscard={handleDiscard}
              noticeText={noticeText}
              proposalError={proposalError}
              regenerate={regenerate}
              setCardValues={setCardValues}
              stagedProposal={stagedProposal}
              statusLabel={statusLabel}
              tokenRef={tokenRef}
            />
          </div>
        </div>

        {!isEmpty ? (
          <ChatComposerFooter
            businessName={businessName}
            composerActions={composerActions}
            composerChips={composerChips}
            detached={detached}
            handleSend={handleSend}
            input={input}
            isLoading={isLoading}
            jumpToLatest={jumpToLatest}
            minting={minting}
            setInput={setInput}
            stop={stop}
          />
        ) : null}
        <div aria-hidden="true" />
      </div>
      {showWatermark ? (
        <div className="flex shrink-0 justify-center pb-4">
          <MadeWithRequo className="static" />
        </div>
      ) : null}
    </div>
  );
}
