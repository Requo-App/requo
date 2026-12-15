import "server-only";

import { getObjectStorage } from "@/lib/storage";
import { storageBuckets } from "@/lib/storage/buckets";

/** Approval artifacts live in the existing private bucket (no new bucket). */
export const approvalArtifactBucket = storageBuckets.businessAssets;

/**
 * Upload-then-attach flow (P1). The artifact row is immutable once created;
 * a re-upload creates a new row (new `artifactVersion`) and approvals move
 * via new versions — never an in-place edit.
 */

/**
 * Token-scoped artifact content for the customer page. Access is granted
 * through the approval token route only — never a public bucket URL. The
 * route streams the bytes, which keeps the behavior identical for Supabase,
 * S3, and local storage (local disk has no signed URL).
 */
export async function getApprovalArtifactContent(input: {
  storagePath: string;
}) {
  return getObjectStorage().get({
    bucket: approvalArtifactBucket,
    path: input.storagePath,
  });
}
