import { createHmac } from "node:crypto";

import { eq, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  businesses,
  businessInviteLinks,
  businessMemberInvites,
  user,
} from "@/lib/db/schema";
import { testDb } from "@/tests/support/db";

const PREFIX = "auth_signup_policy";
const BASE_URL = "http://localhost:3000";
const TOKEN_HASH_SECRET = "test-token-hash-secret-at-least-32-characters";
const BUSINESS_ID = `${PREFIX}_business`;

const { sentMagicLinks } = vi.hoisted(() => ({
  sentMagicLinks: [] as Array<{ email: string; token: string; url: string }>,
}));

vi.mock("@/lib/email/transactional", () => ({
  sendMagicLinkEmail: vi.fn(async (input: { email: string; token: string; url: string }) => {
    sentMagicLinks.push(input);
  }),
  sendPasswordResetEmail: vi.fn(async () => {}),
  sendVerificationEmail: vi.fn(async () => {}),
}));

function hashToken(token: string) {
  return createHmac("sha256", TOKEN_HASH_SECRET)
    .update(token)
    .digest("base64url");
}

type AuthRoute = typeof import("@/app/api/auth/[...all]/route");
let route: AuthRoute;
let auth: typeof import("@/lib/auth/config").auth;
let ownerId = "";

function authPost(path: string, body: unknown, cookie?: string) {
  return new Request(`${BASE_URL}/api/auth${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: BASE_URL,
      referer: `${BASE_URL}/login`,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

function signup(email: string, cookie?: string) {
  return route.POST(
    authPost(
      "/sign-up/email",
      { name: "Signup Test", email, password: "Password123!" },
      cookie,
    ),
  );
}

async function insertEmailInvite(
  email: string,
  token: string,
  options: { expiresAt?: Date } = {},
) {
  await testDb.insert(businessMemberInvites).values({
    id: `${PREFIX}_invite_${token}`,
    businessId: BUSINESS_ID,
    inviterUserId: ownerId,
    email,
    token,
    tokenHash: hashToken(token),
    expiresAt: options.expiresAt ?? new Date(Date.now() + 60 * 60 * 1000),
  });
}

async function insertInviteLink(token: string) {
  await testDb.insert(businessInviteLinks).values({
    id: `${PREFIX}_link_${token}`,
    businessId: BUSINESS_ID,
    createdByUserId: ownerId,
    token,
    tokenHash: hashToken(token),
  });
}

async function magicLinkFor(email: string) {
  sentMagicLinks.length = 0;
  const response = await route.POST(
    authPost("/sign-in/magic-link", {
      email,
      callbackURL: "/home",
      newUserCallbackURL: "/onboarding",
      errorCallbackURL: "/login",
    }),
  );
  expect(response.status).toBe(200);
  expect(sentMagicLinks).toHaveLength(1);
  return sentMagicLinks[0]!;
}

describe("self-hosted signup policy", () => {
  beforeAll(async () => {
    vi.stubEnv("REQUO_DEPLOYMENT_MODE", "self-hosted");
    vi.stubEnv("REQUO_SIGNUP_MODE", "");
    vi.stubEnv("BETTER_AUTH_URL", BASE_URL);
    vi.stubEnv("APP_TOKEN_HASH_SECRET", TOKEN_HASH_SECRET);
    vi.stubEnv("DISABLE_TRANSACTIONAL_EMAILS", "0");
    vi.resetModules();

    ({ auth } = await import("@/lib/auth/config"));
    route = await import("@/app/api/auth/[...all]/route");

    const context = await auth.$context;
    context.rateLimit.enabled = false;
  });

  afterAll(async () => {
    await testDb.delete(businesses).where(eq(businesses.id, BUSINESS_ID));
    await testDb.delete(user).where(like(user.email, `${PREFIX}%`));
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("lets only one concurrent first sign-up succeed and makes it the admin", async () => {
    const responses = await Promise.all([
      signup(`${PREFIX}_first_a@example.com`),
      signup(`${PREFIX}_first_b@example.com`),
    ]);
    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([200, 400]);

    const denied = responses.find((response) => response.status === 400)!;
    await expect(denied.json()).resolves.toMatchObject({
      code: "SIGNUP_INVITE_REQUIRED",
    });

    const rows = await testDb
      .select({ email: user.email, id: user.id, role: user.role })
      .from(user)
      .where(like(user.email, `${PREFIX}%`));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.role).toBe("admin");
    ownerId = rows[0]!.id;

    await testDb.insert(businesses).values({
      id: BUSINESS_ID,
      ownerUserId: ownerId,
      name: "Signup Policy Test",
      slug: BUSINESS_ID.replaceAll("_", "-"),
    });
  });

  it("admits pending email invites and valid invite-link cookies only", async () => {
    const uninvited = await signup(`${PREFIX}_uninvited@example.com`);
    expect(uninvited.status).toBe(400);
    await expect(uninvited.json()).resolves.toMatchObject({
      code: "SIGNUP_INVITE_REQUIRED",
    });

    const invitedEmail = `${PREFIX}_invited@example.com`;
    await insertEmailInvite(invitedEmail, `${PREFIX}_email_token`);
    const invited = await signup(invitedEmail);
    expect(invited.status).toBe(200);
    const [invitedUser] = await testDb
      .select({ role: user.role })
      .from(user)
      .where(eq(user.email, invitedEmail));
    expect(invitedUser?.role).toBe("user");

    const expiredEmail = `${PREFIX}_expired@example.com`;
    await insertEmailInvite(expiredEmail, `${PREFIX}_expired_token`, {
      expiresAt: new Date(Date.now() - 1000),
    });
    expect((await signup(expiredEmail)).status).toBe(400);

    const linkToken = `${PREFIX}_link_token`;
    await insertInviteLink(linkToken);
    expect((await signup(`${PREFIX}_no_cookie@example.com`)).status).toBe(400);
    expect(
      (
        await signup(
          `${PREFIX}_link_ok@example.com`,
          `requo_invite_signup=${linkToken}`,
        )
      ).status,
    ).toBe(200);

    await testDb
      .update(businessInviteLinks)
      .set({ disabledAt: new Date() })
      .where(eq(businessInviteLinks.token, linkToken));
    expect(
      (
        await signup(
          `${PREFIX}_link_disabled@example.com`,
          `requo_invite_signup=${linkToken}`,
        )
      ).status,
    ).toBe(400);

    const cookieInviteEmail = `${PREFIX}_cookie_invited@example.com`;
    const cookieInviteToken = `${PREFIX}_cookie_token`;
    await insertEmailInvite(cookieInviteEmail, cookieInviteToken);
    expect(
      (
        await signup(
          `${PREFIX}_cookie_mismatch@example.com`,
          `requo_invite_signup=${cookieInviteToken}`,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await signup(
          cookieInviteEmail,
          `requo_invite_signup=${cookieInviteToken}`,
        )
      ).status,
    ).toBe(200);
  });

  it("enforces the policy for magic-link sign-up", async () => {
    const deniedEmail = `${PREFIX}_magic_denied@example.com`;
    const deniedLink = await magicLinkFor(deniedEmail);
    const deniedVerify = await route.GET(
      new Request(deniedLink.url, {
        method: "GET",
        headers: { origin: BASE_URL, referer: `${BASE_URL}/login` },
      }),
    );
    expect([302, 307]).toContain(deniedVerify.status);
    const deniedLocation = new URL(
      deniedVerify.headers.get("location")!,
      BASE_URL,
    );
    expect(deniedLocation.searchParams.get("error")).toBe(
      "SIGNUP_INVITE_REQUIRED",
    );
    expect(
      await testDb
        .select({ id: user.id })
        .from(user)
        .where(eq(user.email, deniedEmail)),
    ).toHaveLength(0);

    const invitedEmail = `${PREFIX}_magic_invited@example.com`;
    await insertEmailInvite(invitedEmail, `${PREFIX}_magic_invite`);
    const invitedLink = await magicLinkFor(invitedEmail);
    const invitedVerify = await route.GET(
      new Request(invitedLink.url, {
        method: "GET",
        headers: { origin: BASE_URL, referer: `${BASE_URL}/login` },
      }),
    );
    expect([302, 307]).toContain(invitedVerify.status);
    const invitedLocation = new URL(
      invitedVerify.headers.get("location")!,
      BASE_URL,
    );
    expect(invitedLocation.pathname).toBe("/onboarding");
    const [created] = await testDb
      .select({ emailVerified: user.emailVerified, role: user.role })
      .from(user)
      .where(eq(user.email, invitedEmail));
    expect(created).toMatchObject({ emailVerified: true, role: "user" });
  });

  it("enforces the policy for OAuth user creation", async () => {
    const context = await auth.$context;
    const source = {
      method: "oauth" as const,
      oauth: { providerId: "google" },
    };

    await expect(
      context.internalAdapter.createUser(
        {
          name: "OAuth Denied",
          email: `${PREFIX}_oauth_denied@example.com`,
          emailVerified: true,
        },
        source,
      ),
    ).rejects.toMatchObject({ body: { code: "SIGNUP_INVITE_REQUIRED" } });

    const invitedEmail = `${PREFIX}_oauth_invited@example.com`;
    await insertEmailInvite(invitedEmail, `${PREFIX}_oauth_invite`);
    const created = await context.internalAdapter.createUser(
      { name: "OAuth Invited", email: invitedEmail, emailVerified: true },
      source,
    );
    expect(created.role).toBe("user");
  });
});
