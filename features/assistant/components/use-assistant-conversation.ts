"use client";

import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";

import type { AssistantHistoryRow } from "@/features/assistant/components/message-mapping";
import {
  getLiveChatVersion,
  resolveLiveConversation,
  setConversationDraft,
  setConversationLimitMessage,
  subscribeToLiveChat,
} from "@/features/assistant/live-chat-store";

/**
 * Live-conversation state: resolves the mounted conversation from the
 * module store (adopting URL changes in place) and exposes draft/limit
 * writers that write through the store.
 */
export function useAssistantConversationState({
  userId,
  businessSlug,
  sessionId,
  autoPrompt,
  initialMessages,
}: {
  userId: string;
  businessSlug: string;
  sessionId: string | null;
  autoPrompt?: string | null;
  initialMessages: AssistantHistoryRow[];
}) {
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

  return {
    activeSessionId,
    conversation,
    conversationKey,
    input,
    limitMessage,
    setConversation,
    setInput,
    setLimitMessage,
  };
}
