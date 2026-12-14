"use client";

import type { Dispatch, ReactNode, SetStateAction } from "react";

import { ChatComposer } from "@/components/shared/chat/chat-composer";
import { RecentConversations } from "./assistant-chat-turns";

/** Centered greeting + composer + recent conversations shown before the first turn. */
export function AssistantChatEmptyState({
  composerChips,
  composerActions,
  isLoading,
  stop,
  handleSend,
  setInput,
  input,
  businessSlug,
  userId,
}: {
  composerChips: ReactNode;
  composerActions: ReactNode;
  isLoading: boolean;
  stop: () => void;
  handleSend: (text: string) => Promise<void> | void;
  setInput: Dispatch<SetStateAction<string>> | ((value: string) => void);
  input: string;
  businessSlug: string;
  userId: string;
}) {
  return (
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
  );
}
