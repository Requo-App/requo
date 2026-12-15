import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  contactSupport: vi.fn(),
}));

vi.mock("@/features/support/actions/contact-support", () => ({
  contactSupport: mocks.contactSupport,
}));

import { ContactSupportForm } from "@/features/support/components/contact-support-form";

describe("ContactSupportForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("submits the entered support request", async () => {
    mocks.contactSupport.mockResolvedValue({ success: true });
    render(<ContactSupportForm />);

    fireEvent.change(screen.getByLabelText(/Name/), {
      target: { value: "Ada Lovelace" },
    });
    fireEvent.change(screen.getByLabelText(/Email/), {
      target: { value: "ada@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Message/), {
      target: { value: "Please help with my invoice." },
    });
    fireEvent.submit(screen.getByLabelText(/Message/).closest("form")!);

    await waitFor(() => {
      expect(mocks.contactSupport).toHaveBeenCalled();
    });

    const formData = mocks.contactSupport.mock.calls[0][1] as FormData;
    expect(formData.get("name")).toBe("Ada Lovelace");
    expect(formData.get("email")).toBe("ada@example.com");
    expect(formData.get("topic")).toBe("billing");
    expect(formData.get("message")).toBe("Please help with my invoice.");

    expect(
      await screen.findByText(/Message sent\. We will reply to the email address/),
    ).toBeInTheDocument();
  });

  it("shows field errors returned by the action", async () => {
    mocks.contactSupport.mockResolvedValue({
      error: "Please check the form for errors.",
      fieldErrors: { email: ["Please enter a valid email address"] },
    });
    render(<ContactSupportForm />);

    fireEvent.submit(screen.getByLabelText(/Message/).closest("form")!);

    expect(
      await screen.findByText("Please enter a valid email address"),
    ).toBeInTheDocument();
  });
});
