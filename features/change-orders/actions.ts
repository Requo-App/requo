"use server";

import {
  decideChangeOrderByToken,
} from "@/features/change-orders/mutations";

export type ChangeOrderActionState = {
  error?: string;
  success?: string;
  changeOrderId?: string;
  customerToken?: string;
};

/** Public customer decision on a change order (via the linked P1 token). */

export async function decideChangeOrderForToken(
  token: string,
  _prevState: ChangeOrderActionState,
  formData: FormData,
): Promise<ChangeOrderActionState> {
  const decision = formData.get("decision");
  const approverName = formData.get("approverName");
  const comment = formData.get("comment");

  if (decision !== "approved" && decision !== "rejected") {
    return { error: "Invalid response." };
  }

  try {
    const result = await decideChangeOrderByToken({
      token,
      decision,
      approverName: typeof approverName === "string" && approverName ? approverName : null,
      comment: typeof comment === "string" && comment ? comment : null,
    });

    return result.state === "approved"
      ? { success: "Change approved. Thank you." }
      : { success: "Response recorded. Thank you." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not record your response." };
  }
}
