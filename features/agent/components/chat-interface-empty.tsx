"use client";

import type { Dispatch, ReactNode, SetStateAction } from "react";
import Link from "next/link";

import { BusinessAvatar } from "@/components/shared/business-avatar";
import { ChatComposer } from "@/components/shared/chat/chat-composer";

/** Centered greeting + composer + recommendations shown before the first turn. */
export function ChatEmptyState({
  businessName,
  businessLogoUrl,
  fallbackFormHref,
  recommendations,
  composerChips,
  composerActions,
  input,
  setInput,
  isLoading,
  minting,
  stop,
  handleSend,
}: {
  businessName: string;
  businessLogoUrl?: string | null;
  fallbackFormHref?: string;
  recommendations: string[];
  composerChips: ReactNode;
  composerActions: ReactNode;
  input: string;
  setInput: Dispatch<SetStateAction<string>>;
  isLoading: boolean;
  minting: boolean;
  stop: () => void;
  handleSend: (text: string) => Promise<void>;
}) {
  return (
              <div className="motion-card-enter my-auto flex w-full flex-col items-center gap-5 py-6 text-center">
                <BusinessAvatar
                  loading="eager"
                  logoUrl={businessLogoUrl}
                  name={businessName}
                  size="lg"
                />
                <p className="text-xl font-medium tracking-tight text-balance sm:text-2xl">
                  How can we help?
                </p>
                {fallbackFormHref ? (
                  <p className="motion-delay-2 text-center text-xs text-muted-foreground">
                    Prefer a form?{" "}
                    <Link
                      className="underline underline-offset-4 hover:text-foreground"
                      href={fallbackFormHref}
                    >
                      Use the inquiry form
                    </Link>
                  </p>
                ) : null}
                <div className="w-full">
                  {composerChips}
                  <ChatComposer
                    actions={composerActions}
                    ariaLabel={`Message ${businessName}`}
                    autoFocus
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
                {recommendations.length > 0 ? (
                  <div className="w-full">
                    <p className="px-1 pb-1 text-left text-sm font-medium text-foreground">
                      Recommended for you
                    </p>
                    <div className="flex flex-col divide-y divide-border/60">
                      {recommendations.map((prompt) => (
                        <button
                          className="group flex w-full items-center gap-2 truncate px-1 py-2.5 text-left text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          key={prompt}
                          onClick={() => void handleSend(prompt)}
                          type="button"
                        >
                          <span className="truncate">{prompt}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
  );
}
