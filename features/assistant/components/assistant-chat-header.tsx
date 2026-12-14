"use client";

import { MessageSquarePlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { MobileHeaderSlot, mobileNavbarIconButtonClassName } from "@/components/shell/mobile-header-slot";
import { AssistantHistoryPanel } from "@/features/assistant/components/assistant-history-panel";

/** New-chat button + history panel, portalled into the mobile navbar below lg. */
export function AssistantChatHeader({
  isEmpty,
  onNewChat,
  activeSessionId,
  businessSlug,
  userId,
}: {
  isEmpty: boolean;
  onNewChat: () => void;
  activeSessionId: string | null;
  businessSlug: string;
  userId: string;
}) {
  return (
      <MobileHeaderSlot desktopClassName="flex items-center justify-between gap-2 px-3 pt-3 md:px-6">
        <Button
          aria-label="New chat"
          title="New chat"
          disabled={isEmpty}
          onClick={onNewChat}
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
  );
}
