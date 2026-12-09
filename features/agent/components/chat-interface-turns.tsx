"use client";

/** Chat turn bubbles: visitor message and business reply. */

import { ChatMarkdown } from "@/components/shared/chat/chat-markdown";
import { CopyButton } from "@/components/shared/chat/copy-button";

/** The one bubble on the surface: what the visitor said. */
export function VisitorTurn({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <div className="motion-card-enter chat-bubble max-w-[85%] bg-muted px-4 py-2.5 text-[0.95rem] whitespace-pre-wrap text-foreground">
        {text}
      </div>
    </div>
  );
}

/** The business's reply: plain prose, with a copy action once it has landed. */
export function ReplyTurn({
  streaming,
  text,
}: {
  streaming: boolean;
  text: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <ChatMarkdown content={text} streaming={streaming} />
      {streaming ? null : <CopyButton label="Copy reply" value={text} />}
    </div>
  );
}

