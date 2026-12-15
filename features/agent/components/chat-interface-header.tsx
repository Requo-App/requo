"use client";

import Link from "next/link";
import { Ellipsis, MessageSquarePlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BusinessAvatar } from "@/components/shared/business-avatar";

/** Slim chat header: business identity plus new-chat / fallback-form actions. */
export function ChatHeader({
  businessName,
  businessLogoUrl,
  isEmpty,
  fallbackFormHref,
  handleNewChat,
}: {
  businessName: string;
  businessLogoUrl?: string | null;
  isEmpty: boolean;
  fallbackFormHref?: string;
  handleNewChat: () => void;
}) {
  return (
      <header className="flex shrink-0 items-center gap-3 border-b bg-background px-4 py-3 sm:px-6">
        <BusinessAvatar
          loading="eager"
          logoUrl={businessLogoUrl}
          name={businessName}
        />
        <p className="min-w-0 truncate text-sm leading-tight font-semibold">
          {businessName}
        </p>
        {!isEmpty ? (
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <Button
              onClick={handleNewChat}
              size="sm"
              type="button"
              variant="ghost"
            >
              <MessageSquarePlus data-icon="inline-start" />
              New chat
            </Button>
            {fallbackFormHref ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    aria-label="More options"
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <Ellipsis />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    <DropdownMenuItem asChild>
                      <Link href={fallbackFormHref}>Use inquiry form</Link>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        ) : null}
      </header>
  );
}
