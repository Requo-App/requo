"use client";

import type { Dispatch, ReactNode, SetStateAction } from "react";

import { ChatComposer } from "@/components/shared/chat/chat-composer";
import { ChatJumpToLatest } from "@/components/shared/chat/chat-jump-to-latest";

/** Pinned composer footer shown once the conversation is active. */
export function AssistantChatFooter({
  detached,
  jumpToLatest,
  composerChips,
  composerActions,
  isLoading,
  stop,
  handleSend,
  setInput,
  input,
}: {
  detached: boolean;
  jumpToLatest: () => void;
  composerChips: ReactNode;
  composerActions: ReactNode;
  isLoading: boolean;
  stop: () => void;
  handleSend: (text: string) => Promise<void> | void;
  setInput: Dispatch<SetStateAction<string>> | ((value: string) => void);
  input: string;
}) {
  return (
          <div className="chat-composer-footer z-10 px-3 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-6">
            {detached ? <ChatJumpToLatest onJump={jumpToLatest} /> : null}
            <div className="mx-auto w-full max-w-3xl">
              {composerChips}
              <ChatComposer
                actions={composerActions}
                ariaLabel="Message the assistant"
                busy={isLoading}
                maxLength={2000}
                onStop={stop}
                onSubmit={handleSend}
                onValueChange={setInput}
                placeholder="Ask about inquiries, quotes, or customers"
                value={input}
              />
            </div>
          </div>
  );
}
