import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/shared/notify", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

import { InviteMemberDialog } from "@/features/business-members/components/business-members-manager-invite-dialog";

afterEach(cleanup);

function renderDialog(emailAvailable: boolean) {
  return render(
    <InviteMemberDialog
      email=""
      emailAvailable={emailAvailable}
      isPending={false}
      onEmailChange={vi.fn()}
      onOpenChange={vi.fn()}
      onRoleChange={vi.fn()}
      onSubmit={vi.fn()}
      open
      role="staff"
      inviteLinkUrl="https://requo.test/invite/team-link"
    />,
  );
}

describe("invite member dialog", () => {
  it("shows the copyable invite link when email is unavailable", () => {
    renderDialog(false);

    expect(
      screen.getByText(/Email isn't configured on this installation/),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Email address")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Business invite link")).toHaveValue(
      "https://requo.test/invite/team-link",
    );
    expect(screen.getByRole("button", { name: /Copy link/ })).toBeInTheDocument();
  });

  it("shows the email invite form when email is available", () => {
    renderDialog(true);

    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
    expect(
      screen.queryByText(/Email isn't configured on this installation/),
    ).not.toBeInTheDocument();
  });
});
