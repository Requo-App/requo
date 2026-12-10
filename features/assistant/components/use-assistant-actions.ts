"use client";

import { useCallback, useState } from "react";
import type { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";

import { toast } from "@/components/shared/notify";
import { readFilesAsDataAttachments } from "@/components/shared/chat/attachment-text";
import { confirmAssistantToolAction } from "@/features/assistant/actions";
import { historyToUIMessages } from "@/features/assistant/components/message-mapping";

type AssistantChatHelpers = ReturnType<typeof useChat<UIMessage>>;

/**
 * Send/confirm actions plus attachment and tool-confirmation local state.
 * Files live in local state (File objects can't survive the module-level
 * conversation store) and ride the next send only.
 */
export function useAssistantActions({
  activeSessionId,
  businessSlug,
  isLoading,
  sendMessage,
  setMessages,
  scrollToLatestSmooth,
  setInput,
  setLimitMessage,
}: {
  activeSessionId: string | null;
  businessSlug: string;
  isLoading: boolean;
  sendMessage: AssistantChatHelpers["sendMessage"];
  setMessages: AssistantChatHelpers["setMessages"];
  scrollToLatestSmooth: () => void;
  setInput: (value: string) => void;
  setLimitMessage: (value: string | null) => void;
}) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  // Selected files live in local state (File objects can't survive the
  // module-level conversation store) and ride the next send only.
  const [files, setFiles] = useState<File[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);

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

  return {
    attachError,
    confirmingId,
    files,
    handleCancel,
    handleConfirm,
    handleSend,
    requestBody,
    setAttachError,
    setFiles,
  };
}
