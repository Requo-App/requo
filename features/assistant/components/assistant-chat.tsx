"use client";

import { useCallback, useMemo } from "react";
import { useChat } from "@ai-sdk/react";
import { type UIMessage } from "ai";

import {
  AttachmentChips,
  AttachmentPickerButton,
} from "@/components/shared/chat/chat-attachment-picker";
import { useChatScroll } from "@/components/shared/chat/use-chat-scroll";
import { getBusinessAssistantPath } from "@/features/businesses/routes";
import type { PlanTier } from "@/lib/plans/plans";
import { startNewConversation } from "@/features/assistant/live-chat-store";
import type { AssistantHistoryRow } from "@/features/assistant/components/message-mapping";

import {
  findActiveTool,
  toolLabel,
  toTurnBlocks,
} from "./assistant-chat-utils";
import { UserTurn, AssistantTurn } from "./assistant-chat-turns";
import { AssistantChatHeader } from "./assistant-chat-header";
import { AssistantChatEmptyState } from "./assistant-chat-empty";
import { AssistantChatFooter } from "./assistant-chat-footer";
import { AssistantChatExtras } from "./assistant-chat-extras";
import { useAssistantActions } from "./use-assistant-actions";
import { useAssistantConversationState } from "./use-assistant-conversation";
import {
  useAssistantAutoPrompt,
  useAssistantHistoryAnnounce,
  useAssistantUrlSync,
} from "./use-assistant-sync";

type AssistantChatProps = {
  businessSlug: string;
  businessId: string;
  userId: string;
  plan: PlanTier;
  /** From `?session=`; null for a new chat, whose session the first send mints. */
  sessionId: string | null;
  /** Server-rendered transcript for `sessionId`, used only on a cold load. */
  initialMessages: AssistantHistoryRow[];
  /** Pre-filled prompt (e.g. from the dashboard home box) sent once on arrival. */
  autoPrompt?: string | null;
};

// ---------------------------------------------------------------------------
// Surface
// ---------------------------------------------------------------------------

/**
 * The Assistant surface — one component for a new chat and for any saved
 * conversation, mounted once per visit to the section.
 *
 * With no conversation yet the title and composer sit centred as one block;
 * the first send pins the composer over the bottom of the transcript so only
 * the input box covers messages. The session is minted by that first request
 * (the route returns `X-Session-Id`) and recorded in the URL as `?session=…`,
 * so a reload lands back on it.
 *
 * The conversation is held in a module-level store rather than in React state,
 * which is what lets it survive route refreshes and navigation away.
 */
export function AssistantChat({
  businessSlug,
  businessId,
  userId,
  plan,
  sessionId,
  initialMessages,
  autoPrompt,
}: AssistantChatProps) {
  const assistantPath = getBusinessAssistantPath(businessSlug);
  const {
    activeSessionId,
    conversation,
    conversationKey,
    input,
    limitMessage,
    setConversation,
    setInput,
    setLimitMessage,
  } = useAssistantConversationState({
    autoPrompt,
    businessSlug,
    initialMessages,
    sessionId,
    userId,
  });

  const { messages, sendMessage, regenerate, status, error, setMessages, stop } =
    useChat<UIMessage>({ chat: conversation.chat });

  const isLoading = status === "submitted" || status === "streaming";
  const blocks = useMemo(() => toTurnBlocks(messages), [messages]);
  const activeTool = useMemo(
    () => (isLoading ? findActiveTool(messages) : null),
    [isLoading, messages],
  );
  const isEmpty = blocks.length === 0 && !isLoading;
  const lastBlock = blocks[blocks.length - 1];
  const streamingText =
    isLoading && lastBlock?.kind === "assistant" && lastBlock.text.length > 0;
  const statusLabel = !isLoading
    ? null
    : activeTool
      ? toolLabel(activeTool)
      : streamingText
        ? null
        : "Thinking";

  // A turn that ends on an unanswered user message (stream errored
  // before any content, empty error message, or error state cleared
  // by a remount) must not fail silently — surface the same retry
  // affordance the live error state uses.
  const errorMessage = limitMessage
    ? null
    : error?.message.trim()
      ? error.message
      : !isLoading && lastBlock?.kind === "user"
        ? "The assistant didn't respond. Please try again."
        : null;

  const transcriptKey = useMemo(() => {
    const lastText =
      lastBlock?.kind === "assistant"
        ? lastBlock.text.length
        : lastBlock?.kind === "user"
          ? lastBlock.text.length
          : 0;
    return `${blocks.length}:${lastText}:${statusLabel ?? ""}:${messages.length}`;
  }, [blocks.length, lastBlock, messages.length, statusLabel]);

  const { containerRef, detached, scrollToLatestSmooth, jumpToLatest } =
    useChatScroll({
      contentKey: transcriptKey,
      streaming: isLoading,
    });

  const {
    attachError,
    confirmingId,
    files,
    handleCancel,
    handleConfirm,
    handleSend,
    requestBody,
    setAttachError,
    setFiles,
  } = useAssistantActions({
    activeSessionId,
    businessSlug,
    isLoading,
    scrollToLatestSmooth,
    sendMessage,
    setInput,
    setLimitMessage,
    setMessages,
  });

  const composerActions = (
    <AttachmentPickerButton
      disabled={isLoading}
      maxFiles={2}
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

  // Start over without a navigation: a fresh conversation, whose session the
  // next send mints.
  const handleNewChat = useCallback(() => {
    stop();
    setConversation(startNewConversation({ userId, businessSlug }));
  }, [businessSlug, setConversation, stop, userId]);

  useAssistantUrlSync({ assistantPath, activeSessionId });

  useAssistantAutoPrompt({
    autoPrompt,
    conversation,
    conversationKey,
    messages,
    requestBody,
    sendMessage,
    status,
  });

  useAssistantHistoryAnnounce({
    conversation,
    conversationKey,
    messages,
    status,
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-assistant-pane="">
      {/* New chat on the left, history on the right. Portals into the
          mobile navbar below `lg`. */}
      <AssistantChatHeader
        activeSessionId={activeSessionId}
        businessSlug={businessSlug}
        isEmpty={isEmpty}
        onNewChat={handleNewChat}
        userId={userId}
      />

      {/* Transcript fills the pane; the composer overlays the bottom so only
          the input box covers messages. */}
      <div
        className="chat-stage min-h-0 flex-1"
        data-conversation={isEmpty ? "empty" : "active"}
      >
        <div
          className="chat-stage-transcript ai-chat-scrollbar px-3 md:px-6"
          ref={containerRef}
        >
          <div className="chat-stage-transcript-inner mx-auto flex w-full max-w-3xl flex-1 flex-col gap-7 pt-6 pb-2">
            {isEmpty ? (
              <AssistantChatEmptyState
                businessSlug={businessSlug}
                composerActions={composerActions}
                composerChips={composerChips}
                handleSend={handleSend}
                input={input}
                isLoading={isLoading}
                setInput={setInput}
                stop={stop}
                userId={userId}
              />
            ) : null}

            {blocks.map((block) =>
              block.kind === "user" ? (
                <UserTurn key={block.id} text={block.text} />
              ) : (
                <AssistantTurn
                  block={block}
                  businessSlug={businessSlug}
                  confirmingId={confirmingId}
                  key={block.id}
                  onCancel={handleCancel}
                  onConfirm={handleConfirm}
                  streaming={isLoading && block === lastBlock}
                />
              ),
            )}

            <AssistantChatExtras
              businessId={businessId}
              businessSlug={businessSlug}
              errorMessage={errorMessage}
              limitMessage={limitMessage}
              onRetry={() => void regenerate()}
              plan={plan}
              statusLabel={statusLabel}
              userId={userId}
            />
          </div>
        </div>

        {!isEmpty ? (
          <AssistantChatFooter
            composerActions={composerActions}
            composerChips={composerChips}
            detached={detached}
            handleSend={handleSend}
            input={input}
            isLoading={isLoading}
            jumpToLatest={jumpToLatest}
            setInput={setInput}
            stop={stop}
          />
        ) : null}

        <div aria-hidden="true" />
      </div>
    </div>
  );
}
