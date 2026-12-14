"use client";

import Link from "next/link";
import { MessageSquareDashed, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { getBusinessAssistantPath } from "@/features/businesses/routes";
import { cn } from "@/lib/utils";

import {
  useAssistantHistoryList,
  type HistoryItem,
} from "./use-assistant-history";

/** Conversation history list: cached rows with rename/delete and paging. */
export function HistoryList({
  businessSlug,
  activeSessionId,
  open,
  onNavigate,
  userId,
}: {
  businessSlug: string;
  activeSessionId?: string | null;
  open: boolean;
  onNavigate: () => void;
  userId: string;
}) {
  const {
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
  } = useAssistantHistoryList({ businessSlug, activeSessionId, open, userId });

  return (
    <>
  return (
    <>
      <div className="flex items-center justify-between gap-3 px-4 py-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">Conversations</p>
          <p className="text-xs text-muted-foreground">
            {total
              ? `${total} saved ${total === 1 ? "conversation" : "conversations"}`
              : "Your past chats appear here"}
          </p>
        </div>
      </div>
      <Separator />
      <div
        aria-label="Past conversations"
        className="max-h-[min(26rem,calc(100dvh-11rem))] overflow-y-auto overscroll-contain p-2 sm:max-h-[26rem]"
        role="list"
      >
        {loading ? (
          <div
            aria-label="Loading conversations"
            className="flex flex-col gap-2 p-1"
          >
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : error ? (
          <p className="p-2 text-sm text-destructive-ink">{error}</p>
        ) : items.length === 0 ? (
          <Empty className="min-h-48 border-none bg-transparent p-6 shadow-none">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessageSquareDashed />
              </EmptyMedia>
              <EmptyTitle>No conversations yet</EmptyTitle>
              <EmptyDescription>
                Ask about your inquiries or quotes and the chat is saved here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {items.map((item) => (
              <HistoryRow
                businessSlug={businessSlug}
                editValue={editValue}
                isActive={item.id === activeSessionId}
                isConfirmingDelete={deletingId === item.id}
                isEditing={editingId === item.id}
                item={item}
                key={item.id}
                onCancelDelete={() => setDeletingId(null)}
                onDelete={handleDelete}
                onEditValueChange={setEditValue}
                onNavigate={onNavigate}
                onRenameSubmit={handleRename}
                onRequestDelete={setDeletingId}
                onStartEdit={(entry) => {
                  setEditingId(entry.id);
                  setEditValue(entry.title ?? "");
                }}
              />
            ))}
          </ul>
        )}
        {hasMore && !loading && (
          <div className="pt-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              disabled={loadingMore}
              onClick={() => void loadMore()}
            >
              {loadingMore
                ? "Loading…"
                : `Show more (${total - items.length} remaining)`}
            </Button>
          </div>
        )}
      </div>
    </>
    </>
  );
}

function HistoryRow({
  businessSlug,
  editValue,
  isActive,
  isConfirmingDelete,
  isEditing,
  item,
  onCancelDelete,
  onDelete,
  onEditValueChange,
  onNavigate,
  onRenameSubmit,
  onRequestDelete,
  onStartEdit,
}: {
  businessSlug: string;
  editValue: string;
  isActive: boolean;
  isConfirmingDelete: boolean;
  isEditing: boolean;
  item: HistoryItem;
  onCancelDelete: () => void;
  onDelete: (id: string) => Promise<void>;
  onEditValueChange: (value: string) => void;
  onNavigate: () => void;
  onRenameSubmit: (id: string) => Promise<void>;
  onRequestDelete: (id: string) => void;
  onStartEdit: (item: HistoryItem) => void;
}) {
              return (
                <li key={item.id} role="listitem">
                  {isEditing ? (
                    <form
                      className="flex items-center gap-1 p-1"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void onRenameSubmit(item.id);
                      }}
                    >
                      <Input
                        value={editValue}
                        onChange={(event) => onEditValueChange(event.target.value)}
                        className="h-8 text-sm"
                        maxLength={80}
                        autoFocus
                        aria-label="Conversation title"
                      />
                      <Button type="submit" size="sm" className="h-8">
                        Save
                      </Button>
                    </form>
                  ) : (
                    <div
                      className={cn(
                        "group flex items-center gap-1 rounded-xl px-2 py-2 transition-colors hover:bg-accent/45",
                        isActive && "bg-accent/25",
                      )}
                    >
                      <Link
                        href={`${getBusinessAssistantPath(businessSlug)}?session=${item.id}`}
                        onClick={onNavigate}
                        className="min-w-0 flex-1"
                        aria-current={isActive ? "page" : undefined}
                      >
                        <span className="block truncate text-sm font-medium">
                          {item.title ?? "New conversation"}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {new Date(item.lastMessageAt).toLocaleDateString(
                            undefined,
                            { month: "short", day: "numeric" },
                          )}
                        </span>
                      </Link>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 shrink-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                        onClick={() => onStartEdit(item)}
                        aria-label={`Rename conversation ${item.title ?? ""}`}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      {isConfirmingDelete ? (
                        <Button
                          variant="destructive"
                          size="sm"
                          className="h-7 shrink-0"
                          onClick={() => void onDelete(item.id)}
                        >
                          Confirm
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 shrink-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                          onClick={() => onRequestDelete(item.id)}
                          onBlur={onCancelDelete}
                          aria-label={`Delete conversation ${item.title ?? ""}`}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              );
}
