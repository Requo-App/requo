/**
 * Short-lived hint that this browser arrived through a business invite link.
 * The signup policy still validates the token against the database, so the
 * cookie never grants access on its own.
 */
export const inviteSignupCookieName = "requo_invite_signup";
export const inviteSignupCookieMaxAgeSeconds = 60 * 60 * 24;

const invitePathPrefix = "/invite/";
const inviteTokenPattern = /^[A-Za-z0-9_-]{1,200}$/;

export function normalizeInviteToken(
  value: string | null | undefined,
): string | null {
  if (!value) {
    return null;
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }

  return inviteTokenPattern.test(decoded) ? decoded : null;
}

export function getInviteTokenFromPathname(pathname: string): string | null {
  if (!pathname.startsWith(invitePathPrefix)) {
    return null;
  }

  const segment =
    pathname.slice(invitePathPrefix.length).split("/")[0] ?? "";

  return normalizeInviteToken(segment);
}
