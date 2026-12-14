"use client";

import { useEffect } from "react";
import type { UIMessage } from "ai";

import { collapseAttachmentBlocksForDisplay } from "@/components/shared/chat/attachment-text";
import type { ProposedInquiry } from "@/features/agent/types";

import { sessionKey } from "./chat-interface-utils";
import { toEditableValues, type ProposalValues } from "./proposed-inquiry-card";

/** Restore this visitor's transcript (and pending card) from the stored
 * session token when the tab already holds one. Server state is
 * authoritative; expiry starts clean via forgetSession. */
export function useRestoreAgentTranscript({
  businessSlug,
  forgetSession,
  onRestoreProposal,
  setMessages,
  tokenRef,
}: {
  businessSlug: string;
  forgetSession: () => void;
  onRestoreProposal: (
    proposal: ProposedInquiry,
    values: ProposalValues,
  ) => void;
  setMessages: (messages: UIMessage[]) => void;
  tokenRef: { current: string | null };
}) {
  useEffect(() => {
    let cancelled = false;
    let stored: string | null = null;
    try {
      stored = sessionStorage.getItem(sessionKey(businessSlug));
    } catch {
      stored = null;
    }
    if (!stored) return;
    tokenRef.current = stored;

    void (async () => {
      try {
        const response = await fetch("/api/ai/agent/session", {
          headers: { Authorization: `Bearer ${stored}` },
        });
        if (!response.ok) {
          // Expired or unknown — start clean rather than stranding the visitor.
          if (!cancelled) forgetSession();
          return;
        }
        const data = await response.json();
        const rows: Array<{ id: string; role: "user" | "assistant"; content: string }> =
          Array.isArray(data.messages) ? data.messages : [];
        if (cancelled) return;
        if (rows.length > 0) {
          setMessages(
            rows.map((row) => ({
              id: row.id,
              role: row.role,
              parts: [
                {
                  type: "text",
                  text:
                    row.role === "user"
                      ? collapseAttachmentBlocksForDisplay(row.content)
                      : row.content,
                },
              ],
            })) as UIMessage[],
          );
        }
        const restored = (data.proposedInquiry ?? null) as ProposedInquiry | null;
        if (restored && !cancelled) {
          onRestoreProposal(restored, toEditableValues(restored));
        }
      } catch {
        // Offline or a transient failure: the fresh empty state is fine.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [businessSlug, forgetSession, onRestoreProposal, setMessages, tokenRef]);
}
