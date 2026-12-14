/**
 * Per-slug solution landing content: hero, workflow, proof, FAQ, demo
 * tabs, and customer-view mocks for every solution page.
 */
import {
  BellRing,
  CheckCircle2,
  ClipboardList,
  FileText,
  Package,
  ReceiptText,
  Ruler,
} from "lucide-react";
import type { SolutionDetail } from "./solutions-data-types";
export const fabricationDetail: Record<string, SolutionDetail> = {
  "custom-fabrication-signage": {
    slug: "custom-fabrication-signage",
    shortTitle: "Fabrication & Signage",
    headline: "Requo for custom fabrication & signage",
    description:
      "Collect the specifications, quantities, files, and details you need to quote custom fabrication and signage work — without losing the context behind the order.",
    definition:
      "Custom fabrication and signage quote software prices made-to-order work from specs, not guesswork: quantities, dimensions, materials, deadlines, and artwork files arrive on one order, options are priced line by line, the exact approved version is snapshotted, and it converts into the invoice without retyping.",
    secondaryCtaLabel: "See the custom-order workflow",
    heroCard: {
      cardTitle: "Brightline Retail",
      cardSubtitle: "Custom Signage · $1,850",
      fields: [
        { label: "Quantity", value: "24 · 24 × 36 in" },
        { label: "Material", value: "Acrylic · Matte" },
        { label: "Artwork", value: "4 files on the order" },
      ],
      quoteLabel: "Quote",
      quoteValue: "$1,850",
      statusLabel: "Status",
      statusValue: "Approved",
      note: "Specs locked — ready to invoice",
      quoteStatus: "accepted",
    },
    workflow: [
      "Order inquiry",
      "Specifications",
      "Files",
      "Quote",
      "Follow-up",
      "Approval",
      "Invoice",
      "Payment",
    ],
    demoHeadline: "One custom order. Inquiry to paid.",
    demoIntro:
      "One custom signage order, from inquiry to paid — nothing retyped.",
    demoTabs: [
      {
        id: "inquiry",
        label: "Order inquiry",
        stageHeadline: "The specs arrive complete.",
        stageBody:
          "Quantity, material, artwork, and deadline land on one order — the five facts every custom quote depends on.",
        cardTitle: "Brightline Retail",
        cardSubtitle: "Custom signage inquiry",
        fields: [
          { label: "Specs", value: "24 · 24 × 36 in · Acrylic Matte" },
          { label: "Artwork", value: "4 files attached" },
          { label: "Deadline", value: "Needed in 3 weeks" },
        ],
        quoteLabel: "Estimate basis",
        quoteValue: "$1,850",
        statusLabel: "Order",
        statusValue: "Specs + files in one place",
        note: "Quantity, size, material, and artwork stay together",
        quoteStatus: "draft",
      },
      {
        id: "quote",
        label: "Quote",
        stageHeadline: "Price it without starting over.",
        stageBody:
          "Options sit on the same order — specs and artwork already there. The buyer opens a link.",
        cardTitle: "Brightline Retail",
        cardSubtitle: "Custom Signage · $1,850",
        fields: [
          { label: "Quantity", value: "24 · 24 × 36 in" },
          { label: "Material", value: "Acrylic · Matte" },
          { label: "Terms", value: "Valid 30 days" },
        ],
        quoteLabel: "Quote",
        quoteValue: "$1,850",
        statusLabel: "Status",
        statusValue: "Viewed",
        note: "Secure link · specs and artwork stay on the order · version 1",
        quoteStatus: "sent",
      },
      {
        id: "approval",
        label: "Approval",
        stageHeadline: "Approval locks the specs.",
        stageBody:
          "Finish changes go out as a new version — then the buyer approves the exact specs, ready to invoice.",
        cardTitle: "Brightline Retail",
        cardSubtitle: "Custom Signage · $1,850",
        fields: [
          { label: "Revision", value: "Finish changed · v2 sent" },
          { label: "Decision", value: "Approved" },
          { label: "Specs locked", value: "Qty 24 · Acrylic · Matte" },
        ],
        quoteLabel: "Quote",
        quoteValue: "$1,850",
        statusLabel: "Status",
        statusValue: "Approved",
        note: "Approval snapshots the exact specs — then invoices",
        quoteStatus: "accepted",
      },
      {
        id: "paid",
        label: "Paid",
        stageHeadline: "Approval becomes an invoice.",
        stageBody:
          "The same specs become the invoice. The manual payment is recorded by hand — balance $0.",
        cardTitle: "Brightline Retail",
        cardSubtitle: "Custom Signage · paid",
        fields: [
          { label: "Quote", value: "$1,850 · approved" },
          { label: "Invoice", value: "Sent from the quote" },
          { label: "Payment", value: "Bank transfer · recorded by hand" },
        ],
        quoteLabel: "Balance due",
        quoteValue: "$0",
        statusLabel: "Payment status",
        statusValue: "Paid",
        note: "One active invoice per accepted quote · manual payments only, no pay page",
        quoteStatus: "accepted",
        invoiceStatus: "paid",
      },
    ],
    featuresHeading: "Everything around the custom order.",
    featuresIntro:
      "The pieces that keep made-to-order work quotable — specs, files, and versions, together.",
    features: [
      {
        icon: Ruler,
        title: "Ask for the specs that set the price",
        body: "Custom inquiry fields collect quantity, dimensions, material, finish, and deadline — the five facts every custom quote depends on.",
      },
      {
        icon: FileText,
        title: "Keep artwork on the order",
        body: "Customers attach design files to the inquiry itself. Specs, quantities, and artwork stay together from the first message to approval.",
      },
      {
        icon: Package,
        title: "Price options as line items",
        body: "Different quantities, materials, or finishes each get their own line. When the customer changes the spec, adjust the lines and resend as a new version.",
      },
      {
        icon: CheckCircle2,
        title: "Approve the exact thing",
        body: "Change requests arrive with per-item comments. The approved version snapshots the final specs — so what gets made matches what was quoted.",
      },
      {
        icon: BellRing,
        title: "Never lose a waiting order",
        body: "View tracking shows the quote landed, and follow-up tasks with due dates keep every unapproved order warm until the buyer decides.",
      },
      {
        icon: ReceiptText,
        title: "Invoice the approved order",
        body: "The accepted quote becomes an invoice without retyping specs or quantities. Record manual payments as they arrive; the status follows to paid.",
      },
    ],
    customerView: {
      cardTitle: "Custom Signage · $1,850",
      cardSubtitle: "Qty 24 · Acrylic · Matte",
      fields: [
        { label: "Quantity", value: "24 · 24 × 36 in" },
        { label: "Material", value: "Acrylic · Matte finish" },
      ],
      quoteLabel: "Total",
      quoteValue: "$1,850",
      statusLabel: "Status",
      statusValue: "Quote viewed",
      note: "The buyer opens a secure link — no account needed. They accept, decline, or request changes on individual lines.",
      quoteStatus: "sent",
    },
    faqs: [
      {
        question: "Can customers submit artwork?",
        answer:
          "Yes. Customers can attach design files to the inquiry itself, and the files stay on the order next to the quantities, materials, and notes they belong to.",
      },
      {
        question: "Can I collect custom specifications?",
        answer:
          "Yes. Inquiry forms can collect quantity, dimensions, material, finish, and deadline through custom fields, so the specs arrive before you price.",
      },
      {
        question: "Can I quote different quantities and line items?",
        answer:
          "Yes. Quotes are built from line items with quantity and unit price, so material, production, and finishing options are each priced on their own line. Spec changes go out as new versions.",
      },
      {
        question: "Can I keep artwork and order details together?",
        answer:
          "Yes. Files, specifications, quantities, and your notes live on one inquiry through quoting, revision, and approval — and past orders from the same customer group into a history view by email.",
      },
      {
        question: "How do payments work for custom orders?",
        answer:
          "An accepted quote converts into an invoice without retyping the quoted lines. Record each manual payment — cash, bank transfer, GCash, Maya, check, or other — and the invoice shows as unpaid, partially paid, paid, or overdue. Requo tracks payment status; it does not process cards or online payments.",
      },
    ],
    ctaHeadline: "Turn the next custom request into a clear quote.",
    ctaSub:
      "Collect the specs and files first, then price the work line by line.",
    seoTitle: "Custom Fabrication & Signage Quote Software",
    seoDescription:
      "Quote custom fabrication and signage without guesswork: gather specs and artwork, price options line by line, approve the exact version, and invoice the order.",
    landing: {
      heroEyebrow: "From spec to approved proof",
      heroImage: {
        src: "/marketing/solutions/custom-fabrication-signage/hero-eb95b3a2.jpg",
        alt: "A print shop worker checking a large printed sheet beside rolls of material.",
        width: 3200,
        height: 2133,
        objectPosition: "50% 50%",
        creditUrl:
          "https://www.pexels.com/photo/worker-in-industrial-setting-analyzing-designs-35383623/",
      },
      heroCardSide: "left",
      subhead:
        "Take the specs, quantities, and artwork on one inquiry, price every material and finish option, and invoice the approved order.",
      linkCardsHeading: "Everything around the order.",
      linkCardsIntro:
        "The pieces a fabricator actually touches, from the first request to the final payment.",
      linkCards: [
        {
          icon: ClipboardList,
          title: "Inquiries",
          body: "Custom forms can collect quantity, dimensions, material, finish, deadline, and artwork files before you quote.",
          href: "/features/inquiries",
          linkLabel: "Learn more",
        },
        {
          icon: FileText,
          title: "Quotes",
          body: "Price quantities, materials, and finishing on their own lines, send a secure link, and keep every revision on record.",
          href: "/features/quotes",
          linkLabel: "Learn more",
        },
        {
          icon: ReceiptText,
          title: "Invoices",
          body: "Invoice the approved order, record the deposit and balance, and see what's still due before production.",
          href: "/features/invoices",
          linkLabel: "Learn more",
        },
      ],
      workflowHeading: "From artwork to final payment.",
      workflowIntro:
        "Brightline Retail's $1,850 signage order stays on one record from inquiry to final payment. Every stage below uses the same order — nothing is retyped.",
      workflowSteps: [
        {
          id: "inquiry",
          title: "The specs arrive complete",
          body: "Use custom fields for the specs that set the price — quantity, size, material, finish — and attach artwork to the same request. Free covers three custom fields per service; Pro and Business add more.",
          points: [
            "Quantity and dimensions",
            "Material and finish",
            "Artwork files attached",
          ],
          href: "/features/inquiries",
          linkLabel: "Explore inquiries",
          mock: "inquiry",
        },
        {
          id: "quote",
          title: "Price every option",
          body: "Build the $1,850 order from panels, print and mounting, artwork prep, and delivery. Start from an AI draft or your quote library and adjust every line. Free includes about 10 AI drafts a month.",
          inlineLink: { text: "AI draft", href: "/features/ai" },
          points: [
            "Options and quantities",
            "Quote library or custom lines",
            "Expiry date you control",
          ],
          href: "/features/quotes",
          linkLabel: "Explore quotes",
          mock: "quote",
        },
        {
          id: "send",
          title: "The buyer approves the exact quote version",
          body: "Email the quote or paste its secure link into chat. The buyer opens it on any device, with no account, and can accept, decline, or request changes.",
          points: [
            "No account or app",
            "Comments on individual lines",
            "Viewed timestamp",
          ],
          href: "/features/quotes",
          linkLabel: "Explore the client link",
          mock: "send",
        },
        {
          id: "follow-up",
          title: "Never lose a waiting order",
          body: "Each view updates the timestamp and notifies you. Follow-up tasks with due dates keep the order visible; Pro and Business can send automatic follow-up emails.",
          points: [
            "View timestamp and alert",
            "Tasks with due dates",
            "Automatic nudges on Pro and Business",
          ],
          href: "/features/follow-ups",
          linkLabel: "Explore follow-ups",
          mock: "follow-up",
        },
        {
          id: "payment",
          title: "The approved order becomes an invoice",
          body: "The accepted quote becomes an invoice without retyping the line items. Record each payment by hand as it arrives and the status follows.",
          points: [
            "One active invoice per accepted quote",
            "Manual payments, including partial",
            "Unpaid, partially paid, paid, overdue",
          ],
          href: "/features/invoices",
          linkLabel: "Explore invoices",
          mock: "payment",
        },
      ],
      proofHeading: "Built for made-to-order.",
      proofIntro:
        "Specs, artwork, and finishing options stay attached to the order from first request to final payment.",
      proofFacts: [
        {
          value: "Artwork",
          label: "Attached to the inquiry",
          description:
            "Logo files, proofs, and spec sheets arrive with the request instead of in a separate email.",
        },
        {
          value: "Per-line options",
          label: "Materials, print, and finishing",
          description:
            "Each option keeps its own quantity and price, so the approved version is the version you build.",
        },
        {
          value: "Every version",
          label: "Of the quote stays on record",
          description:
            "Revising archives the previous version, so the approved spec is the spec you invoice.",
        },
      ],
      sample: {
        customer: "Brightline Retail",
        initials: "BR",
        project: "Custom Signage",
        quoteNumber: "Q-6314",
        invoiceNumber: "INV-6314",
        total: "$1,850",
        lineItems: [
          { label: "24 acrylic panels", value: "$1,200" },
          { label: "Print & mounting", value: "$350" },
          { label: "Artwork prep", value: "$200" },
          { label: "Packaging & delivery", value: "$100" },
        ],
        inquiryFields: [
          { label: "Quantity", value: "24" },
          { label: "Size", value: "24 × 36 in" },
          { label: "Material", value: "Acrylic" },
          { label: "Finish", value: "Matte" },
        ],
        attachmentLabel: "Artwork files",
        attachmentCount: "3 attached",
        attachmentTiles: ["Logo", "Proof", "Spec sheet"],
        attachmentSummary: "Qty 24 · 3 files",
        quoteFooter: "Secure link · specs stay on the order",
        followUpTitle: "Follow up on signage quote",
        followUpMessage:
          "Hi team — just checking in on the signage quote. Happy to review the proof.",
        paymentMethod: "Bank transfer",
      },
    },
  },
};
