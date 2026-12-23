import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { getInviteMock, getLinkMock, getSessionMock } = vi.hoisted(() => ({
  getInviteMock: vi.fn(),
  getLinkMock: vi.fn(),
  getSessionMock: vi.fn(),
}));

vi.mock("@/components/shell/auth-shell", () => ({
  AuthShell: ({
    children,
    title,
  }: {
    children: ReactNode;
    title: string;
  }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));
vi.mock("@/features/business-members/queries", () => ({
  getBusinessMemberInviteForToken: getInviteMock,
  getBusinessInviteLinkForToken: getLinkMock,
}));
vi.mock("@/features/business-members/actions", () => ({
  acceptBusinessInviteLinkAction: vi.fn(),
  acceptBusinessMemberInviteAction: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({
  getOptionalSession: getSessionMock,
}));

import { BusinessMemberInviteContent } from "@/features/business-members/components/invite-accept";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("invite page for signed-out visitors", () => {
  it("offers account creation preserving the invite as next", async () => {
    getLinkMock.mockResolvedValue({ businessName: "Acme Studio" });
    getInviteMock.mockResolvedValue(null);
    getSessionMock.mockResolvedValue(null);

    render(
      await BusinessMemberInviteContent({
        token: "tok_123",
        errorParam: undefined,
      }),
    );

    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login?next=%2Finvite%2Ftok_123",
    );
    expect(
      screen.getByRole("link", { name: "Create an account" }),
    ).toHaveAttribute("href", "/signup?next=%2Finvite%2Ftok_123");
    expect(
      screen.getByText("New here? Create an account, then accept this invite."),
    ).toBeInTheDocument();
  });

  it("tells email invitees to sign up with the invited address", async () => {
    getLinkMock.mockResolvedValue(null);
    getInviteMock.mockResolvedValue({
      businessName: "Acme Studio",
      email: "teammate@example.com",
    });
    getSessionMock.mockResolvedValue(null);

    render(
      await BusinessMemberInviteContent({
        token: "email_tok",
        errorParam: undefined,
      }),
    );

    expect(
      screen.getByRole("link", { name: "Create an account" }),
    ).toHaveAttribute("href", "/signup?next=%2Finvite%2Femail_tok");
    expect(
      screen.getByText(/Create an account with/),
    ).toBeInTheDocument();
  });
});
