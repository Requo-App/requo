"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  deleteAssistantSessionAction,
  listAssistantSessionsAction,
  renameAssistantSessionAction,
} from "@/features/assistant/actions";
import {
  ASSISTANT_HISTORY_CHANGED_EVENT,
  appendCachedAssistantHistory,
  assistantHistoriesEqual,
  getCachedAssistantHistory,
  patchCachedAssistantHistoryTitle,
  removeCachedAssistantHistory,
  setCachedAssistantHistory,
} from "@/features/assistant/components/assistant-history-cache";
import { forgetLiveConversation } from "@/features/assistant/live-chat-store";
import { getBusinessAssistantPath } from "@/features/businesses/routes";

export type HistoryItem = {
  id: string;
  title: string | null;
  lastMessageAt: string;
  createdAt: string;
};

const PAGE_SIZE = 20;

/** Keep the history cache warm while the panel is closed (see panel). */
export function useAssistantHistoryWarmCache({
  businessSlug,
  open,
  userId,
}: {
  businessSlug: string;
  open: boolean;
  userId: string;
}) {
  useEffect(() => {
    if (open) return;
    const warm = async () => {
      const result = await listAssistantSessionsAction({
        businessSlug,
        limit: PAGE_SIZE,
        offset: 0,
      });
      if ("error" in result) return;
      setCachedAssistantHistory(userId, businessSlug, result.sessions, result.total);
    };
    window.addEventListener(ASSISTANT_HISTORY_CHANGED_EVENT, warm);
    return () => {
      window.removeEventListener(ASSISTANT_HISTORY_CHANGED_EVENT, warm);
    };
  }, [businessSlug, open, userId]);
}

/** Conversation-history list state: cached seed, pagination, rename/delete. */
export function useAssistantHistoryList({
  businessSlug,
  activeSessionId,
  open,
  userId,
}: {
  businessSlug: string;
  activeSessionId?: string | null;
  open: boolean;
  userId: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState<HistoryItem[]>(
    () => getCachedAssistantHistory(userId, businessSlug)?.items ?? [],
  );
  const [total, setTotal] = useState(
    () => getCachedAssistantHistory(userId, businessSlug)?.total ?? 0,
  );
  const [loading, setLoading] = useState(
    () => getCachedAssistantHistory(userId, businessSlug) == null,
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applyResult = useCallback(
    (
      result: Awaited<ReturnType<typeof listAssistantSessionsAction>>,
      append: boolean,
    ) => {
      if ("error" in result) {
        setError(result.error);
      } else {
        setError(null);
        if (append) {
          appendCachedAssistantHistory(
            userId,
            businessSlug,
            result.sessions,
            result.total,
          );
          setItems((prev) => {
            const seen = new Set(prev.map((item) => item.id));
            return [
              ...prev,
              ...result.sessions.filter((item) => !seen.has(item.id)),
            ];
          });
        } else {
          setCachedAssistantHistory(
            userId,
            businessSlug,
            result.sessions,
            result.total,
          );
          // A silent background revalidate that changed nothing keeps the
          // cached rows as-is instead of flashing the list.
          setItems((prev) =>
            assistantHistoriesEqual(prev, result.sessions)
              ? prev
              : result.sessions,
          );
        }
        setTotal(result.total);
      }
      setLoading(false);
      setLoadingMore(false);
    },
    [businessSlug, userId],
  );

  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    const result = await listAssistantSessionsAction({
      businessSlug,
      limit: PAGE_SIZE,
      offset: items.length,
    });
    applyResult(result, true);
  }, [businessSlug, items.length, applyResult]);

  // Refresh when the panel opens, and whenever a turn completes so titles and
  // ordering stay current without a page reload. The list seeds from the
  // module cache in `useState` above, so a warm reopen paints instantly and
  // this fetch is a silent revalidate — no skeleton. State updates happen in
  // the async callback below, never synchronously in the effect body.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const refresh = async () => {
      const result = await listAssistantSessionsAction({
        businessSlug,
        limit: PAGE_SIZE,
        offset: 0,
      });
      if (!cancelled) {
        applyResult(result, false);
      }
    };
    void refresh();
    window.addEventListener(ASSISTANT_HISTORY_CHANGED_EVENT, refresh);
    return () => {
      cancelled = true;
      window.removeEventListener(ASSISTANT_HISTORY_CHANGED_EVENT, refresh);
    };
  }, [businessSlug, activeSessionId, applyResult, open]);

  const hasMore = items.length < total;

  const handleRename = async (id: string) => {
    const value = editValue.trim();
    if (!value) {
      setEditingId(null);
      return;
    }
    const result = await renameAssistantSessionAction({
      businessSlug,
      sessionId: id,
      title: value,
    });
    if (!("error" in result)) {
      patchCachedAssistantHistoryTitle(userId, businessSlug, id, value);
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, title: value } : item)),
      );
    }
    setEditingId(null);
  };

  const handleDelete = async (id: string) => {
    const result = await deleteAssistantSessionAction({
      businessSlug,
      sessionId: id,
    });
    setDeletingId(null);
    if (!("error" in result)) {
      removeCachedAssistantHistory(userId, businessSlug, id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      setTotal((prev) => Math.max(0, prev - 1));
      // Drop the live copy too, or the deleted conversation would come straight
      // back as this business's last-active chat.
      forgetLiveConversation({ businessSlug, sessionId: id });
      if (id === activeSessionId) {
        router.push(getBusinessAssistantPath(businessSlug));
      }
    }
  };

  return {
    deletingId,
    editValue,
    editingId,
    error,
    handleDelete,
    handleRename,
    hasMore,
    items,
    loadMore,
    loading,
    loadingMore,
    setDeletingId,
    setEditValue,
    setEditingId,
    total,
  };
}
