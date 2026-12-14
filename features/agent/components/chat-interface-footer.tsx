"use client";

import type { Dispatch, ReactNode, SetStateAction } from "react";

import { ChatComposer } from "@/components/shared/chat/chat-composer";
import { ChatJumpToLatest } from "@/components/shared/chat/chat-jump-to-latest";

/** Pinned composer footer shown once the conversation is active. */
export function ChatComposerFooter({
  detached,
  jumpToLatest,
  composerChips,
  composerActions,
  businessName,
  isLoading,
  minting,
  stop,
  handleSend,
  input,
  setInput,
}: {
  detached: boolean;
  jumpToLatest: () => void;
  composerChips: ReactNode;
  composerActions: ReactNode;
  businessName: string;
  isLoading: boolean;
  minting: boolean;
  stop: () => void;
  handleSend: (text: string) => Promise<void>;
  input: string;
  setInput: Dispatch<SetStateAction<string>>;
}) {
  return (
          <div className="chat-composer-footer z-10 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
            {detached ? <ChatJumpToLatest onJump={jumpToLatest} /> : null}
            <div className="mx-auto w-full max-w-3xl">
              {composerChips}
              <ChatComposer
                actions={composerActions}
                ariaLabel={`Message ${businessName}`}
                busy={isLoading}
                disabled={minting}
                maxLength={2000}
                onStop={stop}
                onSubmit={(text) => void handleSend(text)}
                onValueChange={setInput}
                placeholder="Tell us what you're looking for"
                value={input}
              />
            </div>
          </div>
  );
}
