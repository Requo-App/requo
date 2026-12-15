"use client";

/** Hero-preview assistant screen. */

import {
  ArrowUp,
  Clock,
  Paperclip,
  Plus,
} from "lucide-react";

/**
 * The hero preview shows Requo's real product UI, not a generic analytics
 * mock: the home greeting and priority queue, the inquiries table, quotes,
 * follow-ups, and the Assistant. It keeps the measured hero shell (1312px tab
 * strip, 1183x580 window, 12px top radius) while the screens themselves follow
 * the dashboard's sidebar, top bar, stat cards, and status vocabulary.
 */

export function AssistantScreen() {
  return (
    <div className="mx-auto w-full max-w-[840px] px-0 pb-4">
      <div className="flex h-8 items-center justify-between pt-[21px]">
        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Plus aria-hidden="true" className="size-3" />
          New chat
        </span>
        <Clock aria-hidden="true" className="size-3.5 text-muted-foreground" />
      </div>

      <div className="mt-[282px] flex flex-col items-center">
        <h1 className="text-[19.5px] font-semibold tracking-tight text-foreground">
          How can I help with your business?
        </h1>
        <div className="mt-6 w-full rounded-lg border border-border/70 bg-card p-3">
          <p className="text-[13px] text-muted-foreground">
            Ask about inquiries, quotes, or customers
          </p>
          <div className="mt-6 flex items-center gap-2">
            <Paperclip aria-hidden="true" className="size-3.5 text-muted-foreground" />
            <span className="ml-auto grid size-6 place-items-center rounded-md bg-primary text-primary-foreground">
              <ArrowUp aria-hidden="true" className="size-3" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

