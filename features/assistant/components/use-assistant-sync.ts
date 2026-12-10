"use client";

import { useEffect } from "react";
import type { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";

import { notifyAssistantHistoryChanged } from "@/features/assistant/components/assistant-history-cache";
import {
  markConversationAnnounced,
  markConversationAutoSent,
} from "@/features/assistant/live-chat-store";

import type { useAssistantConversationState } from "./use-assistant-conversation";

type AssistantConversationState = ReturnType<
  typeof useAssistantConversationState
>;
type AssistantChatHelpers = ReturnType<typeof useChat<UIMessage>>;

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
  export function useAssistantUrlSync({
  assistantPath,
  activeSessionId,
}: {
  assistantPath: string;
  activeSessionId: string | null;
}) {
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
}

  // Deliver a prompt handed over from the dashboard home box without a second
  // user action. The flag belongs to the conversation, so a remount mid-send
  // cannot fire it twice.
  export function useAssistantAutoPrompt({
  autoPrompt,
  conversation,
  conversationKey,
  messages,
  requestBody,
  sendMessage,
  status,
}: {
  autoPrompt?: string | null;
  conversation: AssistantConversationState["conversation"];
  conversationKey: string;
  messages: UIMessage[];
  requestBody: () => Record<string, string | undefined>;
  sendMessage: AssistantChatHelpers["sendMessage"];
  status: AssistantChatHelpers["status"];
}) {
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
}

  // Let the history panel pick up new titles and ordering once a turn lands.
  export function useAssistantHistoryAnnounce({
  conversation,
  conversationKey,
  messages,
  status,
}: {
  conversation: AssistantConversationState["conversation"];
  conversationKey: string;
  messages: UIMessage[];
  status: AssistantChatHelpers["status"];
}) {
  useEffect(() => {
    if (status !== "ready" || messages.length <= conversation.announced) return;
    markConversationAnnounced(conversationKey, messages.length);
    notifyAssistantHistoryChanged();
  }, [conversation, conversationKey, messages.length, status]);
}
