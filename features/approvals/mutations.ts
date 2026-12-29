import "server-only";

import { and, eq, isNotNull, lte } from "drizzle-orm";

import { writeAuditLog } from "@/features/audit/mutations";
import { notifyApprovalEvent } from "@/features/approvals/notifications";
import { db } from "@/lib/db/client";
import {
  approvalArtifacts,
  approvalChains,
  approvals,
  type ApprovalState,
} from "@/lib/db/schema";
import { assertPublicActionRateLimit } from "@/lib/public-action-rate-limit";
import { hashOpaqueToken } from "@/lib/security/tokens";
import { validateSignerName } from "@/features/quotes/acceptance";
import { recordAnalyticsEvent } from "@/features/analytics/tracking";

type DatabaseTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const approvalRespondRateLimit = {
  action: "approval-respond",
  limit: 30,
  windowMs: 10 * 60 * 1000,
} as const;

/**
 * Business creates an approval (staff+): chain + version 1 `pending` with a
 * customer token link. All subject targets are verified for existence and
 * tenant ownership — no path permits an arbitrary unrelated UUID.
 */

export type ApprovalDecision = "approved" | "changes_requested";

export type DecideApprovalByTokenInput = {
  token: string;
  decision: ApprovalDecision;
  /** Typed-name attestation where the recipe requires it. */
  approverName?: string | null;
  approverEmail?: string | null;
  comment?: string | null;
  scope?: string | null;
  now?: Date;
};

export type ApprovalDecisionOutcome = {
  state: ApprovalState;
  approvalId: string;
  chainId: string;
  businessId: string;
  quoteId: string | null;
  subjectType: string;
  transitioned: boolean;
};

export async function assertApprovalDecisionRateLimit(token: string) {
  return assertPublicActionRateLimit({
    ...approvalRespondRateLimit,
    scope: `approval:${hashOpaqueToken(token.trim())}`,
  });
}

/**
 * Transaction-scoped approval decision used directly by callers that must
 * commit another transition atomically with it (change-order finalization).
 * Side effects that use the global client or external rails belong after
 * commit in the caller.
 */
export async function decideApprovalByTokenInTransaction(
  tx: DatabaseTransaction,
  input: DecideApprovalByTokenInput,
  now: Date,
): Promise<ApprovalDecisionOutcome> {
  const [row] = await tx
    .select({ approval: approvals, chain: approvalChains })
    .from(approvals)
    .innerJoin(approvalChains, eq(approvals.chainId, approvalChains.id))
    .where(
      and(
        eq(approvals.customerTokenHash, hashOpaqueToken(input.token.trim())),
        eq(approvals.businessId, approvalChains.businessId),
      ),
    )
    .limit(1);

  if (!row || row.approval.businessId !== row.chain.businessId) {
    throw new Error("Approval not found.");
  }

  const { approval, chain } = row;
  const baseOutcome = {
    approvalId: approval.id,
    chainId: chain.id,
    businessId: approval.businessId,
    quoteId: chain.quoteId,
    subjectType: chain.subjectType,
  };

  if (approval.state !== "pending") {
    // Idempotent replay: decided state returned, never re-written.
    return { ...baseOutcome, state: approval.state, transitioned: false };
  }

  if (approval.expiresAt && approval.expiresAt.getTime() <= now.getTime()) {
    await tx
      .update(approvals)
      .set({ state: "expired", decidedAt: now, updatedAt: now })
      .where(
        and(
          eq(approvals.id, approval.id),
          eq(approvals.version, approval.version),
          eq(approvals.state, "pending"),
        ),
      );

    return { ...baseOutcome, state: "expired" as ApprovalState, transitioned: false };
  }

  // Post-hash artifact tamper check: the pinned snapshot hash must still
  // describe the referenced artifact version.
  if (approval.artifactId) {
    const [artifact] = await tx
      .select({ artifactVersion: approvalArtifacts.artifactVersion })
      .from(approvalArtifacts)
      .where(eq(approvalArtifacts.id, approval.artifactId))
      .limit(1);

    const pinned = (approval.snapshot as Record<string, unknown>)["artifactVersion"];

    if (!artifact || artifact.artifactVersion !== pinned) {
      throw new Error("The file changed after this approval was requested. Please ask the business for a new link.");
    }
  }

  let approverName: string | null = null;

  if (input.decision === "approved") {
    // Attestation bound to version + hash: typed name required (typed-name
    // precedent); bound by storing alongside the pinned snapshot hash.
    approverName = validateSignerName(input.approverName);

    if (!approverName) {
      throw new Error("Please type your full name to approve.");
    }
  }

  if (input.decision === "changes_requested" && !input.comment?.trim()) {
    throw new Error("Please describe the requested changes.");
  }

  const nextState: ApprovalState =
    input.decision === "approved" ? "approved" : "changes_requested";

  const updated = await tx
    .update(approvals)
    .set({
      state: nextState,
      approverName,
      approverEmail: input.approverEmail?.trim().slice(0, 200) || null,
      decisionComment: input.comment?.trim().slice(0, 2000) || null,
      decidedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(approvals.id, approval.id),
        eq(approvals.version, approval.version),
        eq(approvals.state, "pending"),
      ),
    )
    .returning({ id: approvals.id });

  if (updated.length === 0) {
    // Lost a race with a concurrent decision or the expiry job: re-read.
    const [current] = await tx
      .select({ state: approvals.state })
      .from(approvals)
      .where(eq(approvals.id, approval.id))
      .limit(1);

    return {
      ...baseOutcome,
      state: (current?.state ?? "expired") as ApprovalState,
      transitioned: false,
    };
  }

  await writeAuditLog(tx, {
    businessId: approval.businessId,
    actorUserId: null,
    entityType: chain.quoteId ? "quote" : "business",
    entityId: chain.quoteId ?? approval.businessId,
    action: "approval.decided",
    metadata: {
      approvalChainId: chain.id,
      subjectType: chain.subjectType,
      decision: nextState,
      actor: "customer",
    },
    createdAt: now,
  });

  await notifyApprovalEvent(tx, {
    businessId: approval.businessId,
    type: nextState === "approved" ? "approval_approved" : "approval_changes_requested",
    title: nextState === "approved" ? "Approval granted" : "Changes requested",
    summary: `The customer ${nextState === "approved" ? "approved" : "requested changes on"} "${String((approval.snapshot as Record<string, unknown>)["title"] ?? "the approval")}".`,
    quoteId: chain.quoteId,
    now,
  });

  return { ...baseOutcome, state: nextState, transitioned: true };
}

export async function recordApprovalDecisionAnalytics(
  outcome: ApprovalDecisionOutcome,
  now: Date,
) {
  if (
    !outcome.transitioned ||
    (outcome.state !== "approved" && outcome.state !== "changes_requested")
  ) {
    return;
  }

  await recordAnalyticsEvent({
    businessId: outcome.businessId,
    quoteId: outcome.quoteId,
    eventType:
      outcome.state === "approved"
        ? "approval_approved"
        : "approval_changes_requested",
    visitorHash: hashOpaqueToken(`${outcome.businessId}:customer:${outcome.chainId}`),
    occurredAt: now,
    metadata: {
      subjectKind: outcome.subjectType,
      approvalChainId: outcome.chainId,
      actor: "customer",
    },
  }).catch(() => undefined);
}

/**
 * Customer decides via token link. Conditional-update transition on the
 * exact version row; idempotent replay returns state, never double-writes.
 * Stale versions are rejected by the pending-state predicate.
 */
export async function decideApprovalByToken(input: DecideApprovalByTokenInput) {
  const allowed = await assertApprovalDecisionRateLimit(input.token);

  if (!allowed) {
    throw new Error("Too many attempts. Please try again later.");
  }

  const now = input.now ?? new Date();
  const outcome = await db.transaction((tx) =>
    decideApprovalByTokenInTransaction(tx, input, now),
  );

  await recordApprovalDecisionAnalytics(outcome, now);

  return {
    decided: true as const,
    state: outcome.state,
    approvalId: outcome.approvalId,
    chainId: outcome.chainId,
  };
}

/**
 * Resubmit after changes-requested/expiry (or a new artifact after a
 * decision): supersedes the prior version in the same transaction. The prior
 * row keeps its `approvedAt`/history — supersession, never un-approval.
 */

/**
 * Expiry sweeper (job): targets exact version rows so a newer version is
 * never expired by mistake. Idempotent via the pending-state gate.
 */
export async function expirePendingApprovals(input: { limit?: number; now?: Date } = {}) {
  const now = input.now ?? new Date();
  const limit = input.limit ?? 200;

  const candidates = await db
    .select({ id: approvals.id, version: approvals.version, businessId: approvals.businessId, chainId: approvals.chainId })
    .from(approvals)
    .where(
      and(
        eq(approvals.state, "pending"),
        isNotNull(approvals.expiresAt),
        lte(approvals.expiresAt, now),
      ),
    )
    .limit(limit);

  let expired = 0;

  for (const candidate of candidates) {
    const updated = await db
      .update(approvals)
      .set({ state: "expired", decidedAt: now, updatedAt: now })
      .where(
        and(
          eq(approvals.id, candidate.id),
          eq(approvals.version, candidate.version),
          eq(approvals.state, "pending"),
        ),
      )
      .returning({ id: approvals.id });

    if (updated.length > 0) {
      expired += 1;
      await writeAuditLog(db, {
        businessId: candidate.businessId,
        actorUserId: null,
        entityType: "business",
        entityId: candidate.businessId,
        action: "approval.decided",
        metadata: { approvalChainId: candidate.chainId, decision: "expired", actor: "job" },
        createdAt: now,
      }).catch(() => undefined);
    }
  }

  return { examined: candidates.length, expired };
}
