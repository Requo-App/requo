import { NextResponse } from "next/server";
import { z } from "zod";

import { getApprovalArtifactContent } from "@/features/approvals/artifacts";
import {
  getApprovalArtifactForTokenView,
  getApprovalByCustomerToken,
} from "@/features/approvals/queries";
import { buildContentDisposition } from "@/lib/files";
import { toArrayBuffer } from "@/lib/storage";
import { assertPublicActionRateLimit } from "@/lib/public-action-rate-limit";
import { hashOpaqueToken } from "@/lib/security/tokens";

const artifactRouteParamsSchema = z.object({
  token: z.string().min(1).max(128),
});

/**
 * Token-scoped artifact access: possession of the approval link grants
 * exactly the linked artifact view. The bytes are streamed through this
 * route, never exposed as a public bucket URL. Rate-limited like the
 * quote-response actions.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const parsed = artifactRouteParamsSchema.safeParse(await params);

  if (!parsed.success) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const allowed = await assertPublicActionRateLimit({
    action: "approval-artifact-view",
    scope: `approval-artifact:${hashOpaqueToken(parsed.data.token.trim())}`,
    limit: 60,
    windowMs: 10 * 60 * 1000,
  });

  if (!allowed) {
    return NextResponse.json({ error: "Too many attempts." }, { status: 429 });
  }

  const view = await getApprovalByCustomerToken(parsed.data.token);

  if (!view || !view.approval.artifactId) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const artifact = await getApprovalArtifactForTokenView(view);

  if (!artifact) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  try {
    const object = await getApprovalArtifactContent({
      storagePath: artifact.storagePath,
    });

    return new Response(toArrayBuffer(object.body), {
      headers: {
        "cache-control": "private, no-store",
        "content-disposition": buildContentDisposition(
          artifact.storagePath.split("/").pop() ?? "artifact",
          "inline",
        ),
        "content-type":
          object.contentType ?? "application/octet-stream",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Could not prepare the file." },
      { status: 500 },
    );
  }
}
