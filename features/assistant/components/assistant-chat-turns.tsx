"use client";

/** Assistant chat turns: recent-conversations list, visitor bubble, and assistant reply (tool disclosure + cards + copy). */

import Link from "next/link";
import {
  useEffect,
  useState,
} from "react";

import { ChatMarkdown } from "@/components/shared/chat/chat-markdown";
import { CopyButton } from "@/components/shared/chat/copy-button";
import {
  ToolProcessDisclosure,
} from "@/components/shared/chat/tool-process-disclosure";
import { getBusinessAssistantPath } from "@/features/businesses/routes";
import { cn } from "@/lib/utils";
import {
  ASSISTANT_HISTORY_CHANGED_EVENT,
  getCachedAssistantHistory,
} from "@/features/assistant/components/assistant-history-cache";
import { ToolResultRenderer } from "@/features/assistant/components/tool-result-cards";
import {
  listAssistantSessionsAction,
} from "@/features/assistant/actions";

import {
  type TurnBlock,
} from "./assistant-chat-utils";
// ---------------------------------------------------------------------------
// Recent history
// ---------------------------------------------------------------------------

export type RecentHistoryItem = {
  id: string;
  title: string | null;
  lastMessageAt: string;
};

/**
 * The newest saved conversations under the empty-state composer. Seeds from
 * the shared history cache when the panel has already warmed it, so returning
 * to a new chat paints instantly; otherwise renders nothing until the first
 * page loads — and nothing at all for a brand-new account — so the empty
 * state keeps fitting the viewport.
 */
export function RecentConversations({
  businessSlug,
  userId,
}: {
  businessSlug: string;
  userId: string;
}) {
  const [items, setItems] = useState<RecentHistoryItem[] | null>(
    () =>
      getCachedAssistantHistory(userId, businessSlug)?.items.slice(0, 5).map(
        (session) => ({
          id: session.id,
          title: session.title,
          lastMessageAt: session.lastMessageAt,
        }),
      ) ?? null,
  );

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      const result = await listAssistantSessionsAction({
        businessSlug,
        limit: 5,
        offset: 0,
      });
      if (cancelled || "error" in result) return;
      setItems(
        result.sessions.map((session) => ({
          id: session.id,
          title: session.title,
          lastMessageAt: session.lastMessageAt,
        })),
      );
    };
    void refresh();
    window.addEventListener(ASSISTANT_HISTORY_CHANGED_EVENT, refresh);
    return () => {
      cancelled = true;
      window.removeEventListener(ASSISTANT_HISTORY_CHANGED_EVENT, refresh);
    };
  }, [businessSlug]);

  if (!items || items.length === 0) return null;

  return (
    <div className="w-full">
      <p className="px-1 pb-1 text-left text-sm font-medium text-foreground">
        Recent conversations
      </p>
      <div className="flex flex-col divide-y divide-border/60">
        {items.map((item) => (
          <Link
            className="group flex w-full items-center gap-2 truncate px-1 py-2.5 text-left text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            href={`${getBusinessAssistantPath(businessSlug)}?session=${item.id}`}
            key={item.id}
            prefetch
          >
            <span className="truncate">{item.title ?? "New conversation"}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Turns
// ---------------------------------------------------------------------------

/** The one bubble on the surface: what the owner said. */
export function UserTurn({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <div className="motion-card-enter chat-bubble max-w-[85%] bg-muted px-4 py-2.5 text-sm whitespace-pre-wrap text-foreground">
        {text}
      </div>
    </div>
  );
}

const noop = () => {};

/**
 * A reply: the tool process on top (collapsed to one line), the prose, any
 * structured result cards, then the copy action once the turn has landed.
 */
export function AssistantTurn({
  block,
  businessSlug,
  confirmingId,
  onCancel,
  onConfirm,
  streaming,
}: {
  block: Extract<TurnBlock, { kind: "assistant" }>;
  businessSlug: string;
  confirmingId: string | null;
  onCancel: (confirmationId: string) => void;
  onConfirm: (confirmationId: string) => void;
  streaming: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      {block.steps.length > 0 ? (
        <ToolProcessDisclosure steps={block.steps} />
      ) : null}

      {block.text ? (
        <ChatMarkdown content={block.text} streaming={streaming} />
      ) : null}

      {block.cards.map((card) => {
        const busy =
          Boolean(card.result.confirmationId) &&
          card.result.confirmationId === confirmingId;
        return (
          <div
            aria-busy={busy || undefined}
            className={cn(busy && "pointer-events-none opacity-60")}
            key={card.key}
          >
            <ToolResultRenderer
              businessSlug={businessSlug}
              onCancel={busy ? noop : onCancel}
              onConfirm={busy ? noop : onConfirm}
              result={
                card.result as unknown as Parameters<
                  typeof ToolResultRenderer
                >[0]["result"]
              }
            />
          </div>
        );
      })}

      {block.text && !streaming ? <CopyButton value={block.text} /> : null}
    </div>
  );
}

