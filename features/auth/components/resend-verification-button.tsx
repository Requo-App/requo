"use client";

import { useState } from "react";

import { toast } from "@/components/shared/notify";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/client";

/**
 * Resends the verification email for the address shown on the
 * check-email page. Disabled after a successful send so the action
 * cannot be spammed from this screen (the server rate-limits too).
 */
export function ResendVerificationButton({
  email,
  callbackURL,
}: {
  email: string;
  callbackURL: string;
}) {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleResend() {
    setPending(true);
    const result = await authClient.sendVerificationEmail({
      email,
      callbackURL,
    });
    setPending(false);

    if (result.error) {
      toast.error("We couldn't resend the verification email. Try again shortly.");
      return;
    }

    setSent(true);
    toast.success("Verification email sent.");
  }

  return (
    <Button
      type="button"
      variant="ghost"
      disabled={pending || sent}
      onClick={handleResend}
    >
      {pending
        ? "Sending..."
        : sent
          ? "Verification email sent"
          : "Resend verification email"}
    </Button>
  );
}
