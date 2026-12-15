"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { UIMessage } from "ai";

import { approveAgentProposalAction } from "@/features/agent/actions-proposal-approve";
import { discardAgentProposalAction } from "@/features/agent/actions-discard";
import type { ProposedInquiry } from "@/features/agent/types";

import {
  cleanProposalForApproval,
  findLatestProposal,
} from "./chat-interface-utils";
import { toEditableValues, type ProposalValues } from "./proposed-inquiry-card";

/** Staged-proposal lifecycle for the chat card: adopt live revisions from
 * the message stream, and approve/discard through the server actions. */
export function useChatProposalActions({
  messages,
  scrollToLatestSmooth,
  tokenRef,
}: {
  messages: UIMessage[];
  scrollToLatestSmooth: () => void;
  tokenRef: { current: string | null };
}) {
  const [stagedProposal, setStagedProposal] =
    useState<ProposedInquiry | null>(null);
  const [cardValues, setCardValues] = useState<ProposalValues | null>(null);
  const [approving, setApproving] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [proposalError, setProposalError] = useState<string | null>(null);

  // Live turns render the proposing tool's output part. A superseding
  // proposal replaces the old one in place rather than stacking a second
  // card — latest wins. Server state stays authoritative (reload path above).
  const liveProposal = useMemo(() => findLatestProposal(messages), [messages]);

  useEffect(() => {
    if (!liveProposal) return;
    if (stagedProposal?.id === liveProposal.id) return;
    // A revision supersedes: adopt the new values. The revision was built
    // from the staged values the server already merged, so a manual edit
    // the visitor typed survives here rather than being clobbered.
    // Syncing the external message stream into local card state.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Adopt the server-provided proposal revision.
    setStagedProposal(liveProposal);
    setCardValues(toEditableValues(liveProposal));
    setProposalError(null);
  }, [liveProposal, stagedProposal?.id]);

  const handleApprove = useCallback(async () => {
    const token = tokenRef.current;
    const proposal = stagedProposal;
    if (!token || !proposal || proposal.status !== "pending" || !cardValues)
      return;
    setApproving(true);
    setProposalError(null);
    const cleaned = cleanProposalForApproval(cardValues);
    const result = await approveAgentProposalAction({
      sessionToken: token,
      values: cleaned,
      proposalId: proposal.id,
    });
    setApproving(false);
    if (!result.success) {
      setProposalError(result.error);
      return;
    }
    // The card stays as the receipt of what was submitted. The composer stays
    // live so the visitor can ask a follow-up without opening a new
    // conversation.
    setStagedProposal({
      ...proposal,
      status: "approved",
      inquiryId: result.inquiryId,
      values: cleaned as ProposedInquiry["values"],
    });
    scrollToLatestSmooth();
  }, [stagedProposal, cardValues, scrollToLatestSmooth, tokenRef]);

  const handleDiscard = useCallback(async () => {
    const token = tokenRef.current;
    const proposal = stagedProposal;
    if (!token || !proposal || proposal.status !== "pending") return;
    setDiscarding(true);
    setProposalError(null);
    const result = await discardAgentProposalAction({
      sessionToken: token,
      proposalId: proposal.id,
    });
    setDiscarding(false);
    if (!result.success) {
      setProposalError(result.error);
      return;
    }
    // Discarding leaves the conversation open — no confirmation, no new
    // session. The persisted assistant line tells the model it was declined.
    setStagedProposal(null);
    setCardValues(null);
  }, [stagedProposal, tokenRef]);

  /** Restore path entry point used by the transcript restore hook. */
  const restoreProposal = useCallback(
    (proposal: ProposedInquiry, values: ProposalValues) => {
      setStagedProposal(proposal);
      setCardValues(values);
    },
    [],
  );

  /** Reset for a fresh conversation (new-chat action). */
  const clearProposal = useCallback(() => {
    setStagedProposal(null);
    setCardValues(null);
    setProposalError(null);
  }, []);

  /** Session-expiry reset: drop the card without touching the transcript. */
  const clearProposalOnExpiry = useCallback(() => {
    setStagedProposal(null);
    setCardValues(null);
  }, []);

  return {
    approving,
    cardValues,
    clearProposal,
    clearProposalOnExpiry,
    discarding,
    handleApprove,
    handleDiscard,
    proposalError,
    restoreProposal,
    setCardValues,
    stagedProposal,
  };
}
