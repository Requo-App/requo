import { and, count, eq, gt, isNull, sql } from "drizzle-orm";
import { APIError } from "better-auth/api";

import { db } from "@/lib/db/client";
import {
  businessInviteLinks,
  businessMemberInvites,
  user,
} from "@/lib/db/schema";
import { isSelfHostedDeployment } from "@/lib/deployment";
import { env } from "@/lib/env";
import { hashOpaqueToken } from "@/lib/security/tokens";

export const signupErrorCodes = {
  closed: "SIGNUP_CLOSED",
  inviteOnly: "SIGNUP_INVITE_REQUIRED",
} as const;

export const signupErrorMessages = {
  closed: "New sign-ups are closed on this installation.",
  inviteOnly:
    "New sign-ups are invite-only. Open your invite link or ask a business owner for an invite.",
} as const;

export type SignupDeniedReason = keyof typeof signupErrorCodes;

type SignupAdmission =
  | { allowed: true; role: "admin" | null }
  | { allowed: false; reason: SignupDeniedReason };

export type SignupMode = "open" | "invite-only" | "closed";

export function resolveSignupMode(input: {
  explicit?: SignupMode;
  selfHosted: boolean;
}): SignupMode {
  return input.explicit ?? (input.selfHosted ? "invite-only" : "open");
}

export function getSignupMode(): SignupMode {
  return resolveSignupMode({
    explicit: env.REQUO_SIGNUP_MODE,
    selfHosted: isSelfHostedDeployment(),
  });
}

async function isFirstSelfHostedUser() {
  if (!isSelfHostedDeployment()) {
    return false;
  }

  const [row] = await db.select({ total: count() }).from(user);

  return Number(row?.total ?? 0) === 0;
}

async function hasInviteAdmission(
  email: string | null | undefined,
  inviteToken: string | null | undefined,
) {
  const normalizedEmail = email?.trim().toLowerCase() ?? "";
  const now = new Date();

  if (normalizedEmail) {
    const [emailInvite] = await db
      .select({ id: businessMemberInvites.id })
      .from(businessMemberInvites)
      .where(
        and(
          sql`lower(${businessMemberInvites.email}) = ${normalizedEmail}`,
          gt(businessMemberInvites.expiresAt, now),
        ),
      )
      .limit(1);

    if (emailInvite) {
      return true;
    }
  }

  if (!inviteToken) {
    return false;
  }

  const tokenHash = hashOpaqueToken(inviteToken);
  const [link] = await db
    .select({ id: businessInviteLinks.id })
    .from(businessInviteLinks)
    .where(
      and(
        eq(businessInviteLinks.tokenHash, tokenHash),
        isNull(businessInviteLinks.disabledAt),
      ),
    )
    .limit(1);

  if (link) {
    return true;
  }

  const [emailInviteByToken] = await db
    .select({ id: businessMemberInvites.id })
    .from(businessMemberInvites)
    .where(
      and(
        eq(businessMemberInvites.tokenHash, tokenHash),
        gt(businessMemberInvites.expiresAt, now),
        normalizedEmail
          ? sql`lower(${businessMemberInvites.email}) = ${normalizedEmail}`
          : sql`false`,
      ),
    )
    .limit(1);

  return Boolean(emailInviteByToken);
}

export async function evaluateSignupAdmission(input: {
  email?: string | null;
  inviteToken?: string | null;
}): Promise<SignupAdmission> {
  // The first self-hosted account bootstraps the install regardless of the
  // configured signup mode and becomes its admin.
  if (await isFirstSelfHostedUser()) {
    return { allowed: true, role: "admin" };
  }

  const mode = getSignupMode();

  if (mode === "open") {
    return { allowed: true, role: null };
  }

  if (mode === "closed") {
    return { allowed: false, reason: "closed" };
  }

  if (await hasInviteAdmission(input.email, input.inviteToken)) {
    return { allowed: true, role: null };
  }

  return { allowed: false, reason: "inviteOnly" };
}

export function createSignupPolicyError(reason: SignupDeniedReason) {
  return APIError.from("BAD_REQUEST", {
    code: signupErrorCodes[reason],
    message: signupErrorMessages[reason],
  });
}

export async function applySignupPolicy(input: {
  email?: string | null;
  inviteToken?: string | null;
}) {
  const admission = await evaluateSignupAdmission(input);

  if (!admission.allowed) {
    throw createSignupPolicyError(admission.reason);
  }

  return admission.role === "admin"
    ? { data: { role: "admin" as const } }
    : undefined;
}
