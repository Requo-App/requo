import { describe, expect, it } from "vitest";

import {
  getInviteTokenFromPathname,
  normalizeInviteToken,
} from "@/lib/auth/invite-signup-cookie";
import { resolveSignupMode } from "@/lib/auth/signup-policy";

describe("signup mode defaults", () => {
  it("defaults to open on cloud and invite-only on self-hosted", () => {
    expect(resolveSignupMode({ selfHosted: false })).toBe("open");
    expect(resolveSignupMode({ selfHosted: true })).toBe("invite-only");
  });

  it("lets an explicit mode override the deployment default", () => {
    expect(
      resolveSignupMode({ explicit: "closed", selfHosted: false }),
    ).toBe("closed");
    expect(
      resolveSignupMode({ explicit: "open", selfHosted: true }),
    ).toBe("open");
    expect(
      resolveSignupMode({ explicit: "invite-only", selfHosted: false }),
    ).toBe("invite-only");
  });
});

describe("invite token parsing", () => {
  it("extracts a token from an invite pathname", () => {
    expect(getInviteTokenFromPathname("/invite/abc_DEF-123")).toBe(
      "abc_DEF-123",
    );
    expect(getInviteTokenFromPathname("/invite/abc/extra")).toBe("abc");
  });

  it("rejects non-invite paths and unsafe token values", () => {
    expect(getInviteTokenFromPathname("/login")).toBeNull();
    expect(getInviteTokenFromPathname("/invite/")).toBeNull();
    expect(getInviteTokenFromPathname("/invite/bad%2Ftoken")).toBeNull();
    expect(getInviteTokenFromPathname("/invite/has spaces")).toBeNull();
    expect(normalizeInviteToken("%E0%A4%A")).toBeNull();
    expect(normalizeInviteToken("token.value")).toBeNull();
  });

  it("decodes percent-encoded tokens", () => {
    expect(normalizeInviteToken("abc%5F123")).toBe("abc_123");
  });
});
