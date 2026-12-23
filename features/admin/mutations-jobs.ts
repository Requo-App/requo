/** Admin background job actions: retry a failed job. */
"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";

import { requireAdminUser } from "@/features/admin/access";
import { writeAdminAuditLog } from "@/features/admin/audit";
import { retryFailedJob } from "@/features/admin/jobs-service";
import { resolveAuditContext } from "@/features/admin/mutations-shared";
import { adminIdSchema } from "@/features/admin/schemas-shared";
import type { AdminActionResult } from "@/features/admin/types";
import {
  adminAuditTag,
  adminDashboardTag,
  adminSystemTag,
} from "@/lib/cache/admin-tags";

const adminRetryJobSchema = z.object({ jobId: adminIdSchema }).strict();

export async function retryJobAction(input: {
  jobId: string;
}): Promise<AdminActionResult> {
  const { session: authSession, user: admin } = await requireAdminUser();
  const auditContext = resolveAuditContext(admin, authSession);

  const parsed = adminRetryJobSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "We couldn't retry that job. Refresh and try again." };
  }

  const { jobId } = parsed.data;
  const updated = await retryFailedJob(jobId);

  if (!updated) {
    return { ok: false, error: "That job is no longer failed." };
  }

  try {
    await writeAdminAuditLog({
      context: auditContext,
      action: "job.retry",
      targetType: "job",
      targetId: updated.id,
      metadata: { jobName: updated.jobName },
    });
  } catch (error) {
    console.error("Failed to write job.retry admin audit log.", error);
    return {
      ok: false,
      error:
        "The job was queued for retry, but the audit record could not be written.",
    };
  }

  revalidateTag(adminAuditTag(), "max");
  revalidateTag(adminDashboardTag(), "max");
  revalidateTag(adminSystemTag(), "max");
  revalidatePath("/admin/jobs");

  return { ok: true, message: `${updated.jobName} queued for retry.` };
}
