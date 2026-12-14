/**
 * Per-slug solution landing content: hero, workflow, proof, FAQ, demo
 * tabs, and customer-view mocks for every solution page.
 */
import {
  BellRing,
  Camera,
  CheckCircle2,
  ClipboardList,
  FileText,
  ReceiptText,
} from "lucide-react";
import type { SolutionDetail } from "./solutions-data-types";
export const photoVideoDetail: Record<string, SolutionDetail> = {
  "photo-video": {
    slug: "photo-video",
    shortTitle: "Photo & Video",
    headline: "Requo for photo & video studios",
    description:
      "Capture shoot dates, venues, coverage hours, and deliverables on one inquiry, approve the package with the client, and follow it from first message to paid.",
    definition:
      "Photo and video quote software prices shoots from coverage, not guesswork: date, venue, hours, and deliverables land on one inquiry, line items build the package, the client approves the exact version through a secure link, and the accepted quote becomes the invoice.",
    secondaryCtaLabel: "See the shoot workflow",
    heroCard: {
      cardTitle: "Harper Wedding",
      cardSubtitle: "Full-day coverage · $3,800",
      fields: [
        { label: "Date", value: "June 14" },
        { label: "Coverage", value: "8 hours · 2 shooters" },
        { label: "Deliverables", value: "400+ edited photos" },
      ],
      quoteLabel: "Quote",
      quoteValue: "$3,800",
      statusLabel: "Status",
      statusValue: "Approved",
      note: "Package and date approved",
      quoteStatus: "accepted",
    },
    workflow: [
      "Shoot inquiry",
      "Date & coverage",
      "Package",
      "Quote",
      "Follow-up",
      "Approval",
      "Invoice",
      "Payment",
    ],
    demoHeadline: "One shoot. Inquiry to paid.",
    demoIntro:
      "One wedding booking, from inquiry to paid — nothing retyped.",
    demoTabs: [
      {
        id: "inquiry",
        label: "Shoot inquiry",
        stageHeadline: "The date arrives first.",
        stageBody:
          "Date, venue, coverage hours, and deliverables land on one inquiry — the facts every shoot quote depends on.",
        cardTitle: "Harper Wedding",
        cardSubtitle: "June 14 inquiry",
        fields: [
          { label: "Date", value: "June 14" },
          { label: "Venue", value: "Rosewood Barn" },
          { label: "Coverage", value: "8 hours · 2 shooters" },
        ],
        quoteLabel: "Deliverables asked",
        quoteValue: "400+ edited photos + album",
        statusLabel: "Requirements",
        statusValue: "Date + venue + hours upfront",
        note: "Reference photos stay on the inquiry",
        quoteStatus: "draft",
      },
      {
        id: "quote",
        label: "Quote",
        stageHeadline: "Price the package without starting over.",
        stageBody:
          "Coverage and deliverables sit on the same inquiry. The client opens a link, approves the package, and the date is theirs.",
        cardTitle: "Harper Wedding",
        cardSubtitle: "Full-day coverage · $3,800",
        fields: [
          { label: "Package", value: "Full-day coverage" },
          { label: "Rights", value: "Personal use spelled out" },
          { label: "Terms", value: "Valid 30 days" },
        ],
        quoteLabel: "Quote",
        quoteValue: "$3,800",
        statusLabel: "Status",
        statusValue: "Viewed",
        note: "Secure link · package approval · version 1",
        quoteStatus: "sent",
      },
      {
        id: "paid",
        label: "Paid",
        stageHeadline: "Approval becomes an invoice.",
        stageBody:
          "The retainer-plus-balance schedule prefills the draft invoice. The manual payment is recorded by hand — balance $0.",
        cardTitle: "Harper Wedding",
        cardSubtitle: "Full-day coverage · paid",
        fields: [
          { label: "Quote", value: "$3,800 · approved" },
          { label: "Invoice", value: "Prefilled from the schedule" },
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
    featuresHeading: "Everything around the shoot inquiry.",
    featuresIntro:
      "The pieces that turn a date and a rough idea into a booked, billable shoot.",
    features: [
      {
        icon: Camera,
        title: "Collect coverage facts upfront",
        body: "Custom inquiry fields capture the shoot date, venue, coverage hours, and deliverables — plus usage rights, so the license is explicit before final files ship.",
      },
      {
        icon: CheckCircle2,
        title: "Approve the package, not a thread",
        body: "The client approves the exact package version through a secure link — or requests changes with a comment. Revisions become new versions, never silent edits.",
      },
      {
        icon: BellRing,
        title: "Never lose an unbooked date",
        body: "View tracking shows the quote landed. Follow-up tasks with due dates keep every pending shoot warm until the client decides.",
      },
      {
        icon: ReceiptText,
        title: "Invoice the approved shoot",
        body: "The accepted quote becomes an invoice without retyping the package, prefilled from the retainer-and-balance schedule. Record each payment by hand as it arrives. Requo tracks payment status; it does not process cards or online payments.",
      },
    ],
    customerView: {
      cardTitle: "Harper Wedding · $3,800",
      cardSubtitle: "Full-day coverage package",
      fields: [
        { label: "Date", value: "June 14 · 8 hours" },
        { label: "Deliverables", value: "400+ edited photos + album" },
      ],
      quoteLabel: "Total",
      quoteValue: "$3,800",
      statusLabel: "Status",
      statusValue: "Quote viewed",
      note: "The client opens a secure link — no account needed. They approve, or request changes with a comment.",
      quoteStatus: "sent",
    },
    faqs: [
      {
        question: "How do clients approve a shoot package?",
        answer:
          "Through a secure link: they approve the exact package version, or request changes with a comment. Revisions become new versions, so the approved record never changes silently.",
      },
      {
        question: "Can I split payment into a retainer and balance?",
        answer:
          "Yes. Commercial schedules on the quote split the total into retainer, milestone, or balance items, and the accepted schedule prefills the draft invoice. Payments themselves are recorded by hand — Requo never moves money.",
      },
      {
        question: "How do payments work for shoots?",
        answer:
          "The approved quote converts into an invoice without retyping the package. Record each payment by hand as it arrives — including partial ones — and the invoice shows as unpaid, partially paid, paid, or overdue. Requo tracks payment status; it does not process cards or online payments.",
      },
    ],
    ctaHeadline: "Book the next shoot with confidence.",
    ctaSub:
      "Pin the coverage facts early, approve the package, follow it to paid.",
    seoTitle: "Photo & Video Quote Software",
    seoDescription:
      "Quote photo and video shoots with confidence: capture date, venue, and coverage, approve the package through a secure link, and invoice to paid.",
    landing: {
      heroEyebrow: "From inquiry to booked shoot",
      heroImage: {
        src: "/marketing/solutions/photo-video/hero-08e941b3.jpg",
        alt: "A photographer adjusting a camera mounted on a stand in a studio.",
        width: 3200,
        height: 2133,
        objectPosition: "40% 50%",
        creditUrl:
          "https://www.pexels.com/photo/professional-photographer-in-studio-setting-with-camera-32092180/",
      },
      heroCardSide: "left",
      subhead:
        "Capture the date, venue, coverage, and deliverables up front, send a package the client can approve, and keep the booking moving to payment.",
      linkCardsHeading: "Everything around the shoot.",
      linkCardsIntro:
        "The pieces a photographer or videographer actually touches, from the first inquiry to the final payment.",
      linkCards: [
        {
          icon: ClipboardList,
          title: "Inquiries",
          body: "Custom forms collect the shoot date, venue, duration, budget, and reference files before you quote.",
          href: "/features/inquiries",
          linkLabel: "Learn more",
        },
        {
          icon: FileText,
          title: "Quotes",
          body: "Price coverage and deliverables on their own lines, send a secure link, and keep every revision on record.",
          href: "/features/quotes",
          linkLabel: "Learn more",
        },
        {
          icon: ReceiptText,
          title: "Invoices",
          body: "Invoice the booked package, record the retainer and balance, and see what's still due before the shoot.",
          href: "/features/invoices",
          linkLabel: "Learn more",
        },
      ],
      workflowHeading: "From date hold to final payment.",
      workflowIntro:
        "Harper's $3,800 full-day coverage stays on one record from inquiry to final payment. Every stage below uses the same booking — nothing is retyped.",
      workflowSteps: [
        {
          id: "inquiry",
          title: "The date arrives first",
          body: "The inquiry captures the shoot date, venue, duration, budget, and reference files. The facts every coverage quote depends on arrive together.",
          points: [
            "Date and venue",
            "Coverage length",
            "Reference files attached",
          ],
          href: "/features/inquiries",
          linkLabel: "Explore inquiries",
          mock: "inquiry",
        },
        {
          id: "quote",
          title: "Price the package from the facts",
          body: "Build the $3,800 package from coverage, edited photos, and the album. Start from an AI draft or your quote library and adjust every line. Free includes about 10 AI drafts a month.",
          inlineLink: { text: "AI draft", href: "/features/ai" },
          points: [
            "Coverage and deliverables",
            "Quote library or custom lines",
            "Expiry date you control",
          ],
          href: "/features/quotes",
          linkLabel: "Explore quotes",
          mock: "quote",
        },
        {
          id: "send",
          title: "The client approves the package",
          body: "Send the quote by email or paste its secure link into chat. The client opens it on any device, with no account, and can approve or request changes.",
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
          title: "Never lose an unbooked date",
          body: "Each view updates the timestamp and notifies you. Follow-up tasks with due dates keep the date warm; Pro and Business can send automatic follow-up emails.",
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
          title: "The booking becomes an invoice",
          body: "The accepted quote becomes an invoice without retyping the package. Record each payment by hand — retainer, balance, or partial — and the status follows.",
          points: [
            "One active invoice per accepted quote",
            "Retainer and balance, recorded by hand",
            "Unpaid, partially paid, paid, overdue",
          ],
          href: "/features/invoices",
          linkLabel: "Explore invoices",
          mock: "payment",
        },
      ],
      proofHeading: "Built for the booking.",
      proofIntro:
        "The date, venue, coverage, and package stay on one record from inquiry to final payment.",
      proofFacts: [
        {
          value: "Date + venue",
          label: "Required on the shoot inquiry",
          description:
            "Coverage, duration, and references arrive with the request, before you price the package.",
        },
        {
          value: "Retainer or balance",
          label: "Recorded by hand",
          description:
            "Record each payment as it arrives; the invoice shows partially paid, paid, or overdue.",
        },
        {
          value: "Every revision",
          label: "Saved as a new version",
          description:
            "Changing the package archives the last version, so the booking matches the approved quote.",
        },
      ],
      sample: {
        customer: "Harper Wedding",
        initials: "HW",
        project: "Full-Day Coverage",
        quoteNumber: "Q-4188",
        invoiceNumber: "INV-4188",
        total: "$3,800",
        lineItems: [
          { label: "8 hours, 2 shooters", value: "$2,400" },
          { label: "400+ edited photos", value: "$900" },
          { label: "Album design", value: "$500" },
        ],
        inquiryFields: [
          { label: "Date", value: "June 14" },
          { label: "Venue", value: "Rosewood Barn" },
          { label: "Coverage", value: "8 hours" },
          { label: "Deliverables", value: "400+ photos + album" },
        ],
        attachmentLabel: "Reference files",
        attachmentCount: "3 attached",
        attachmentTiles: ["Venue", "Mood", "Shot list"],
        attachmentSummary: "Budget $3–5k · 3 files",
        quoteFooter: "Secure link · package approval",
        followUpTitle: "Follow up on wedding quote",
        followUpMessage:
          "Hi Harper — just checking in on the coverage quote. Happy to adjust the package.",
        paymentMethod: "Bank transfer",
      },
    },
  },
};
