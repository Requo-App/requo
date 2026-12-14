/** AI tour previews: AI drafting and assistant. */
"use client";

import {
  Sparkles,
} from "lucide-react";

import { PreviewSidebar } from "./tour-previews-shared";
export function AiDraftingPreview() {
  return (
    <div className="flex gap-3">
      <PreviewSidebar highlight="Quotes" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="rounded-lg border border-border/50 bg-card p-3">
          <p className="text-[11px] font-medium text-foreground">Draft with AI</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            Turn an inquiry into a polished quote in seconds.
          </p>
          <div className="mt-2 flex items-center gap-2.5 rounded-md border border-primary/15 bg-primary/[0.04] px-2.5 py-2">
            <Sparkles className="size-4 shrink-0 text-primary-ink" />
            <div className="min-w-0">
              <p className="truncate text-[10px] font-medium text-foreground">
                Build a quote from this inquiry
              </p>
              <p className="truncate text-[9px] text-muted-foreground">
                Uses your quote library and business knowledge for context
              </p>
            </div>
          </div>
          <div className="mt-1.5 flex flex-col gap-1.5">
            <div className="rounded-md border border-border/50 px-2.5 py-2">
              <p className="text-[10px] font-medium text-foreground">Line items suggested from your quote library</p>
              <p className="text-[9px] text-muted-foreground">Edit, add, or remove before sending</p>
            </div>
            <div className="rounded-md border border-border/50 px-2.5 py-2">
              <p className="text-[10px] font-medium text-foreground">Follow-up message drafted for you</p>
              <p className="text-[9px] text-muted-foreground">Ready to send when a quote goes quiet</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AssistantPreview() {
  return (
    <div className="flex gap-3">
      <PreviewSidebar highlight="Assistant" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="rounded-lg border border-border/50 bg-card p-3">
          <p className="text-[11px] font-medium text-foreground">Assistant</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            Ask about your business — it can search, draft, and run operations.
          </p>
          <div className="mt-2 flex flex-col gap-1.5">
            <div className="rounded-md border border-border/50 px-2.5 py-2">
              <p className="text-[10px] font-medium text-foreground">
                You: Which quotes are waiting on a response?
              </p>
            </div>
            <div className="rounded-md border border-primary/15 bg-primary/[0.04] px-2.5 py-2">
              <div className="flex items-start gap-2">
                <Sparkles className="mt-0.5 size-3 shrink-0 text-primary-ink" />
                <p className="text-[10px] text-muted-foreground">
                  3 sent quotes haven&apos;t been viewed yet — want me to draft
                  follow-ups?
                </p>
              </div>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-2 rounded-md border border-border/60 bg-muted/30 px-2.5 py-1.5">
            <span className="text-[10px] text-muted-foreground">
              Ask your assistant…
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
