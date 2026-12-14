"use client";

import { useState } from "react";
import { History } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";

import { useAssistantHistoryWarmCache } from "./use-assistant-history";
import { HistoryList } from "./assistant-history-panel-list";

/**
 * Conversation history for the Assistant, opened from a button in the chat
 * header. Mirrors the notification bell: a popover on desktop, a bottom sheet
 * on mobile.
 */
export function AssistantHistoryPanel({
  businessSlug,
  activeSessionId,
  userId,
}: {
  businessSlug: string;
  activeSessionId?: string | null;
  /** The signed-in member: the cache is scoped per member, not per business. */
  userId: string;
}) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  // Keep the cache warm while the panel is closed, so the next open paints
  // instantly with fresh titles and ordering. The open list fetches for
  // itself; this only covers the closed state to avoid a double fetch.
  useAssistantHistoryWarmCache({ businessSlug, open, userId });

  const trigger = (
    <Button
      aria-label="Open conversation history"
      size="icon-sm"
      type="button"
      variant="ghost"
    >
      <History className="size-4" />
    </Button>
  );

  const content = (
    <HistoryList
      businessSlug={businessSlug}
      activeSessionId={activeSessionId}
      userId={userId}
      open={open}
      onNavigate={() => setOpen(false)}
    />
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent
          className="h-[min(34rem,calc(100dvh-0.75rem))] rounded-t-2xl"
          side="bottom"
          showCloseButton={false}
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Conversations</SheetTitle>
            <SheetDescription>
              Open, rename, or delete a saved conversation.
            </SheetDescription>
          </SheetHeader>
          <SheetBody className="gap-0 p-0">{content}</SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Popover modal={false} onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(23rem,calc(100vw-1.5rem))] rounded-2xl p-0"
        sideOffset={10}
      >
        {content}
      </PopoverContent>
    </Popover>
  );
}
