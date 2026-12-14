"use server";

import { decideApprovalByToken } from "@/features/approvals/mutations";

export type ApprovalActionState = {
  error?: string;
  success?: string;
  customerToken?: string;
};

export async function decideApprovalForToken(
  token: string,
  _prevState: ApprovalActionState,
  formData: FormData,
): Promise<ApprovalActionState> {
  const decision = formData.get("decision");
  const approverName = formData.get("approverName");
  const approverEmail = formData.get("approverEmail");
  const comment = formData.get("comment");

  if (decision !== "approved" && decision !== "changes_requested") {
    return { error: "Invalid response." };
  }

  try {
    const result = await decideApprovalByToken({
      token,
      decision,
      approverName: typeof approverName === "string" && approverName ? approverName : null,
      approverEmail: typeof approverEmail === "string" && approverEmail ? approverEmail : null,
      comment: typeof comment === "string" && comment ? comment : null,
    });

    return result.state === "approved"
      ? { success: "Approved. Thank you." }
      : { success: "Feedback sent to the business. Thank you." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not record your response." };
  }
}
