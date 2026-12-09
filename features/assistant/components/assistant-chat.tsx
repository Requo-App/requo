"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useChat } from "@ai-sdk/react";
import { type UIMessage } from "ai";
import { MessageSquarePlus, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { MobileHeaderSlot, mobileNavbarIconButtonClassName } from "@/components/shell/mobile-header-slot";
import { ChatComposer } from "@/components/shared/chat/chat-composer";
import {
  AttachmentChips,
  AttachmentPickerButton,
} from "@/components/shared/chat/chat-attachment-picker";
import {
  readFilesAsDataAttachments,
} from "@/components/shared/chat/attachment-text";
import { ChatJumpToLatest } from "@/components/shared/chat/chat-jump-to-latest";
import { ChatStatusLine } from "@/components/shared/chat/chat-status-line";
import { toast } from "@/components/shared/notify";
import { useChatScroll } from "@/components/shared/chat/use-chat-scroll";
import { getBusinessAssistantPath } from "@/features/businesses/routes";
import type { PlanTier } from "@/lib/plans/plans";
import { AssistantHistoryPanel } from "@/features/assistant/components/assistant-history-panel";
import {
  notifyAssistantHistoryChanged,
} from "@/features/assistant/components/assistant-history-cache";
import {
  confirmAssistantToolAction,
} from "@/features/assistant/actions";
import { UpgradePrompt } from "@/features/entitlements/components/upgrade-prompt";
import {
  historyToUIMessages,
  type AssistantHistoryRow,
} from "@/features/assistant/components/message-mapping";
import {
  getLiveChatVersion,
  markConversationAnnounced,
  markConversationAutoSent,
  resolveLiveConversation,
  setConversationDraft,
  setConversationLimitMessage,
  startNewConversation,
  subscribeToLiveChat,
} from "@/features/assistant/live-chat-store";

import {
  findActiveTool,
  friendlyAssistantError,
  toolLabel,
  toTurnBlocks,
} from "./assistant-chat-utils";
import {
  RecentConversations,
  UserTurn,
  AssistantTurn,
} from "./assistant-chat-turns";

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
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  // Selected files live in local state (File objects can't survive the
  // module-level conversation store) and ride the next send only.
  const [files, setFiles] = useState<File[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);
  const assistantPath = getBusinessAssistantPath(businessSlug);

  /**
   * The conversation itself lives outside React (`live-chat-store`), so a route
   * refresh, a server action, or a trip to another dashboard page cannot throw
   * away the transcript or cut off a stream. Coming back through the sidebar
   * reopens whatever was last open in this business.
   */
  const [conversation, setConversation] = useState(() =>
    resolveLiveConversation({
      userId,
      businessSlug,
      sessionId,
      // A `?q=` hand-off from the dashboard is a new question, not a resume.
      preferNew: Boolean(autoPrompt),
      // Read lazily: the server transcript is only touched when a conversation
      // has to be built from scratch — a live one always outranks a snapshot.
      history: () => initialMessages,
    }),
  );

  // Store writes (a minted session, composer text, a plan-limit notice) happen
  // outside React state, so re-render on the store's version instead.
  useSyncExternalStore(
    subscribeToLiveChat,
    getLiveChatVersion,
    getLiveChatVersion,
  );

  const conversationKey = conversation.key;
  const activeSessionId = conversation.sessionId;
  const input = conversation.draft;
  const limitMessage = conversation.limitMessage;

  const setInput = useCallback(
    (value: string) => setConversationDraft(conversationKey, value),
    [conversationKey],
  );

  const setLimitMessage = useCallback(
    (value: string | null) =>
      setConversationLimitMessage(conversationKey, value),
    [conversationKey],
  );

  // The URL can point at a different conversation than the one on screen — the
  // history panel links to `?session=…`, and a reload arrives cold. Adopt it in
  // place rather than remounting the surface.
  useEffect(() => {
    const next = resolveLiveConversation({
      userId,
      businessSlug,
      sessionId,
      history: () => initialMessages,
    });
    // Syncing the router's URL — an external system — into the mounted surface.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConversation((current) => (current === next ? current : next));
  }, [businessSlug, initialMessages, sessionId, userId]);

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

  const refreshFromSession = useCallback(async () => {
    const id = activeSessionId;
    if (!id) return;
    const response = await fetch(
      `/api/ai/assistant/session/${id}?businessSlug=${businessSlug}`,
    );
    if (!response.ok) return;
    const data = await response.json();
    setMessages(historyToUIMessages(data.messages ?? []));
  }, [activeSessionId, businessSlug, setMessages]);

  /**
   * Read at send time rather than captured once, so the session id minted by
   * the first send is attached to every message after it.
   */
  const requestBody = useCallback(
    () => ({
      businessSlug,
      sessionId: activeSessionId ?? undefined,
    }),
    [activeSessionId, businessSlug],
  );

  const handleSend = useCallback(
    (text: string) => {
      if (isLoading) return;
      const attached = files;
      setInput("");
      setFiles([]);
      setAttachError(null);
      setLimitMessage(null);
      if (attached.length === 0) {
        void sendMessage({ text }, { body: requestBody() });
      } else {
        // Files travel as data URLs in the JSON body (never as message
        // parts), so history never re-sends bytes. The server parses them
        // for this turn only.
        void (async () => {
          try {
            const attachments = await readFilesAsDataAttachments(attached);
            void sendMessage({ text }, { body: { ...requestBody(), attachments } });
          } catch {
            setAttachError("Couldn't read those files. Try again.");
            setInput(text);
          }
        })();
      }
      // Deliberate, smooth — acknowledges the reader's own send.
      scrollToLatestSmooth();
    },
    [
      files,
      isLoading,
      requestBody,
      scrollToLatestSmooth,
      sendMessage,
      setInput,
      setLimitMessage,
    ],
  );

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
  }, [businessSlug, stop, userId]);

  /**
   * Keep the URL on the live conversation, as a search param on this same
   * route. A path change (the old `/assistant/chat/<id>`) leaves the router's
   * canonical URL disagreeing with the mounted page, and the next refresh
   * settles that by swapping the page segment out from under an open stream.
   * Rewriting in place also drops `?q=`, so a reload cannot resend a hand-off.
   *
   * No dependency list on purpose: the guard is two string reads, and the URL
   * changes underneath this surface (sidebar link, history traversal) without
   * any prop or store value changing.
   */
  useEffect(() => {
    // A render that lands while the router is already on another page must not
    // drag the URL back to the Assistant.
    if (window.location.pathname !== assistantPath) return;
    const target = activeSessionId
      ? `${assistantPath}?session=${activeSessionId}`
      : assistantPath;
    if (`${window.location.pathname}${window.location.search}` === target) {
      return;
    }
    window.history.replaceState(null, "", target);
  });

  // Deliver a prompt handed over from the dashboard home box without a second
  // user action. The flag belongs to the conversation, so a remount mid-send
  // cannot fire it twice.
  useEffect(() => {
    if (!autoPrompt || conversation.autoSent || status !== "ready") return;
    markConversationAutoSent(conversationKey);
    if (messages.length > 0) return;
    void sendMessage({ text: autoPrompt }, { body: requestBody() });
  }, [
    autoPrompt,
    conversation,
    conversationKey,
    messages.length,
    requestBody,
    sendMessage,
    status,
  ]);

  // Let the history panel pick up new titles and ordering once a turn lands.
  useEffect(() => {
    if (status !== "ready" || messages.length <= conversation.announced) return;
    markConversationAnnounced(conversationKey, messages.length);
    notifyAssistantHistoryChanged();
  }, [conversation, conversationKey, messages.length, status]);

  const handleDecision = useCallback(
    async (confirmationId: string, decision: "approved" | "rejected") => {
      const id = activeSessionId;
      if (!id) return;
      setConfirmingId(confirmationId);
      const result = await confirmAssistantToolAction({
        businessSlug,
        sessionId: id,
        confirmationId,
        decision,
      });
      setConfirmingId(null);
      await refreshFromSession();

      // A refused operation comes back as `ok: false` with the reason. The
      // transcript shows it, but the owner also needs to see why nothing
      // happened.
      if ("ok" in result && result.ok === false) {
        toast.error(result.error);
      }
    },
    [activeSessionId, businessSlug, refreshFromSession],
  );

  const handleConfirm = useCallback(
    (confirmationId: string) => void handleDecision(confirmationId, "approved"),
    [handleDecision],
  );

  const handleCancel = useCallback(
    (confirmationId: string) => void handleDecision(confirmationId, "rejected"),
    [handleDecision],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-assistant-pane="">
      {/* New chat on the left, history on the right. Portals into the
          mobile navbar below `lg`. */}
      <MobileHeaderSlot desktopClassName="flex items-center justify-between gap-2 px-3 pt-3 md:px-6">
        <Button
          aria-label="New chat"
          title="New chat"
          disabled={isEmpty}
          onClick={handleNewChat}
          size="sm"
          className={mobileNavbarIconButtonClassName}
          type="button"
          variant="ghost"
        >
          <MessageSquarePlus data-icon="inline-start" />
          <span className="hidden lg:inline">New chat</span>
        </Button>
        <AssistantHistoryPanel
          activeSessionId={activeSessionId}
          businessSlug={businessSlug}
          userId={userId}
        />
      </MobileHeaderSlot>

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
              <div className="motion-card-enter my-auto flex w-full flex-col items-center gap-5 py-6 text-center">
                <p className="text-xl font-medium tracking-tight text-balance sm:text-2xl">
                  How can I help with your business?
                </p>
                <div className="w-full">
                  {composerChips}
                  <ChatComposer
                    actions={composerActions}
                    ariaLabel="Message the assistant"
                    autoFocus
                    busy={isLoading}
                    maxLength={2000}
                    onStop={stop}
                    onSubmit={handleSend}
                    onValueChange={setInput}
                    placeholder="Ask about inquiries, quotes, or customers"
                    value={input}
                  />
                </div>
                <RecentConversations businessSlug={businessSlug} userId={userId} />
              </div>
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

            {error && !limitMessage ? (
              <div className="flex items-center gap-2 text-sm text-destructive-ink" role="alert">
                <p>{friendlyAssistantError(error.message || "")}</p>
                <Button
                  aria-label="Retry response"
                  onClick={() => void regenerate()}
                  size="icon-xs"
                  type="button"
                  variant="ghost"
                >
                  <RotateCcw />
                </Button>
              </div>
            ) : null}
          </div>
        </div>

        {!isEmpty ? (
          <div className="chat-composer-footer z-10 px-3 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-6">
            {detached ? <ChatJumpToLatest onJump={jumpToLatest} /> : null}
            <div className="mx-auto w-full max-w-3xl">
              {composerChips}
              <ChatComposer
                actions={composerActions}
                ariaLabel="Message the assistant"
                busy={isLoading}
                maxLength={2000}
                onStop={stop}
                onSubmit={handleSend}
                onValueChange={setInput}
                placeholder="Ask about inquiries, quotes, or customers"
                value={input}
              />
            </div>
          </div>
        ) : null}

        <div aria-hidden="true" />
      </div>
    </div>
  );
}

