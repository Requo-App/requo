import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-optimistic-mutation", () => ({
  useOptimisticMutation: () => ({
    runMutation: vi.fn(),
    isPendingKey: () => false,
  }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { InquiryManageDropdown } from "@/features/inquiries/components/inquiry-manage-dropdown";
import { InvoiceManageDropdown } from "@/features/invoices/components/invoice-manage-dropdown";
import { QuoteManageDropdown } from "@/features/quotes/components/quote-manage-dropdown";

const inquiryAction = async () => ({});
const quoteAction = async () => ({});
const invoiceAction = async () => ({});

const pdfHref = "/businesses/acme/inquiries/inquiry-1/export?format=pdf";
const pngHref = "/businesses/acme/inquiries/inquiry-1/export?format=png";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function expectExportLinks() {
  const user = userEvent.setup();
  const fetchMock = vi.fn(async () => ({
    ok: true,
    status: 200,
    blob: async () => new Blob(["export"], { type: "application/pdf" }),
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-disposition"
          ? 'attachment; filename="export.pdf"'
          : null,
    },
  }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: vi.fn(() => "blob:mock-url"),
    revokeObjectURL: vi.fn(),
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

  await user.click(screen.getByRole("button", { name: "More actions" }));

  const pdfItem = await screen.findByRole("menuitem", { name: "Export PDF" });
  expect(pdfItem).toBeInTheDocument();
  expect(screen.getByRole("menuitem", { name: "Export PNG" })).toBeInTheDocument();
  expect(screen.queryByText("Export (Pro feature)")).not.toBeInTheDocument();

  // Selecting Export PDF downloads through the fetch helper (failures toast
  // instead of opening a blank error tab — see download-export.test.ts).
  await user.click(pdfItem);
  expect(fetchMock).toHaveBeenCalledWith(pdfHref);
}

describe("record export dropdowns", () => {
  it("mounts the status submenu outside the scrolling menu surface", async () => {
    const user = userEvent.setup();
    render(
      <InquiryManageDropdown
        workflowStatus="new"
        recordState="active"
        businessInquiryListHref="/businesses/acme/inquiries"
        statusAction={inquiryAction}
        archiveAction={inquiryAction}
        unarchiveAction={inquiryAction}
        deleteAction={inquiryAction}
        pdfHref={pdfHref}
        pngHref={pngHref}
      />,
    );

    await user.click(screen.getByRole("button", { name: "More actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Status" }));

    const submenu = (await screen.findByRole("menuitem", { name: "New" })).closest(
      '[data-slot="dropdown-menu-sub-content"]',
    );
    const menu = document.querySelector('[data-slot="dropdown-menu-content"]');

    expect(submenu).not.toBeNull();
    expect(menu).not.toBeNull();
    expect(menu?.contains(submenu)).toBe(false);
  });

  it("shows inquiry PDF and PNG exports without a plan gate", async () => {
    render(
      <InquiryManageDropdown
        workflowStatus="new"
        recordState="active"
        businessInquiryListHref="/businesses/acme/inquiries"
        statusAction={inquiryAction}
        archiveAction={inquiryAction}
        unarchiveAction={inquiryAction}
        deleteAction={inquiryAction}
        pdfHref={pdfHref}
        pngHref={pngHref}
      />,
    );

    await expectExportLinks();
  });

  it("shows quote PDF and PNG exports without a plan gate", async () => {
    render(
      <QuoteManageDropdown
        archiveAction={quoteAction}
        businessQuoteListHref="/businesses/acme/quotes"
        deleteDraftAction={quoteAction}
        isArchived={false}
        restoreArchivedAction={quoteAction}
        status="sent"
        voidAction={quoteAction}
        pdfHref={pdfHref}
        pngHref={pngHref}
      />,
    );

    await expectExportLinks();
  });

  it("shows invoice PDF and PNG exports without a plan gate", async () => {
    render(
      <InvoiceManageDropdown
        editHref={null}
        printHref={null}
        canVoid={false}
        voidAction={invoiceAction}
        pdfHref={pdfHref}
        pngHref={pngHref}
      />,
    );

    await expectExportLinks();
  });
});
