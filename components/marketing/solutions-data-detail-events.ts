/**
 * Per-slug solution landing content: hero, workflow, proof, FAQ, demo
 * tabs, and customer-view mocks for every solution page.
 */
import {
  BellRing,
  CalendarDays,
  ClipboardList,
  FileText,
  ReceiptText,
  Users,
} from "lucide-react";
import type { SolutionDetail } from "./solutions-data-types";
export const eventsDetail: Record<string, SolutionDetail> = {
  "events-rentals": {
    slug: "events-rentals",
    shortTitle: "Events & Rentals",
    headline: "Requo for event & rental businesses",
    description:
      "Capture event dates, venues, guest counts, and budgets on one inquiry, and follow every event from first message to paid.",
    definition:
      "Event quote software prices the occasion from the facts every event depends on: date, venue, and guest count land on one inquiry, line items build the services, the organizer reviews them through a secure link, and the accepted quote becomes the invoice.",
    secondaryCtaLabel: "See the event workflow",
    heroCard: {
      cardTitle: "Corporate Event",
      cardSubtitle: "Full Production · $12,500",
      fields: [
        { label: "Date", value: "October 24" },
        { label: "Guests", value: "180" },
        { label: "Package", value: "Full Production" },
      ],
      quoteLabel: "Quote",
      quoteValue: "$12,500",
      statusLabel: "Status",
      statusValue: "Quote viewed",
      note: "Follow up before the date books out",
      quoteStatus: "sent",
    },
    workflow: [
      "Event inquiry",
      "Date & requirements",
      "Services",
      "Quote",
      "Follow-up",
      "Approval",
      "Invoice",
      "Payment",
    ],
    demoHeadline: "One event. Inquiry to paid.",
    demoIntro:
      "One corporate event, from inquiry to paid — nothing retyped.",
    demoTabs: [
      {
        id: "inquiry",
        label: "Event inquiry",
        stageHeadline: "The date arrives first.",
        stageBody:
          "Date, venue, and guest count land on one inquiry — the facts every event quote depends on.",
        cardTitle: "Corporate Event",
        cardSubtitle: "October 24 · 180 guests inquiry",
        fields: [
          { label: "Date", value: "October 24" },
          { label: "Venue", value: "Grand Hall, Riverside" },
          { label: "Guests", value: "180" },
        ],
        quoteLabel: "Services asked",
        quoteValue: "AV · Lighting · Stage",
        statusLabel: "Requirements",
        statusValue: "Date + venue + count upfront",
        note: "Setup + teardown notes stay on the inquiry",
        quoteStatus: "draft",
      },
      {
        id: "quote",
        label: "Quote",
        stageHeadline: "Price the services without starting over.",
        stageBody:
          "Services sit on the same event — date and venue already there. The organizer opens a link to review the priced services and respond.",
        cardTitle: "Corporate Event",
        cardSubtitle: "Full Production · $12,500",
        fields: [
          { label: "Services", value: "AV · Lighting · Stage · Setup" },
          { label: "Guests", value: "180" },
          { label: "Terms", value: "Valid 30 days" },
        ],
        quoteLabel: "Quote",
        quoteValue: "$12,500",
        statusLabel: "Status",
        statusValue: "Viewed",
        note: "Secure link · version 1",
        quoteStatus: "sent",
      },
      {
        id: "paid",
        label: "Paid",
        stageHeadline: "Approval becomes an invoice.",
        stageBody:
          "The same services become the invoice. The manual payment is recorded by hand — balance $0.",
        cardTitle: "Corporate Event",
        cardSubtitle: "Full Production · paid",
        fields: [
          { label: "Quote", value: "$12,500 · approved" },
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
    featuresHeading: "Everything around the event inquiry.",
    featuresIntro:
      "The pieces that turn a date and a rough idea into a priced, approved, billable event.",
    features: [
      {
        icon: CalendarDays,
        title: "Collect the date before anything else",
        body: "Custom inquiry fields capture the event date, venue, guest count, and services requested — the facts every event quote depends on.",
      },
      {
        icon: Users,
        title: "Keep the event details on the record",
        body: "The inquiry keeps the date, venue, duration, and guest count together. When the scope changes, the business proposes a change order and the organizer approves the delta through a secure link.",
      },
      {
        icon: BellRing,
        title: "Never lose an unbooked date",
        body: "View tracking shows the quote landed. Follow-up tasks with due dates keep every pending event warm until the organizer decides.",
      },
      {
        icon: ReceiptText,
        title: "Invoice the approved event",
        body: "The approved quote becomes an invoice without retyping the services. Record each payment by hand as it arrives — including partial ones — and the status follows from unpaid to paid. Requo tracks payment status; it does not process cards or online payments.",
      },
    ],
    customerView: {
      cardTitle: "Corporate Event · $12,500",
      cardSubtitle: "Full Production services",
      fields: [
        { label: "Date", value: "October 24 · 180 guests" },
        { label: "Services", value: "AV · Lighting · Stage · Setup" },
      ],
      quoteLabel: "Total",
      quoteValue: "$12,500",
      statusLabel: "Status",
      statusValue: "Quote viewed",
      note: "The organizer opens a secure link — no account needed. They review the services, accept, decline, or request changes.",
      quoteStatus: "sent",
    },
    faqs: [
      {
        question: "How is the guest count handled?",
        answer:
          "Guest count is collected on the inquiry with the date and venue; it is the fourth starter custom field, so Free leaves it off. If it changes after approval, the business proposes updated services in a change order, and the organizer approves the delta through a secure link.",
      },
      {
        question: "What happens when event details change after approval?",
        answer:
          "Changes go through change orders: the business proposes added, removed, or adjusted services, the organizer approves the delta through a secure link, and only approved changes update the current scope and total.",
      },
      {
        question: "How do payments work for events?",
        answer:
          "The approved quote converts into an invoice without retyping the services. Record each payment by hand as it arrives — including partial ones — and the invoice shows as unpaid, partially paid, paid, or overdue. Requo tracks payment status; it does not process cards or online payments.",
      },
    ],
    ctaHeadline: "Keep the next event opportunity moving.",
    ctaSub:
      "Pin the details early, price the services, follow it to paid.",
    seoTitle: "Event & Rental Quote Software",
    seoDescription:
      "Quote events and rentals from the date, venue, and guest count. Price services line by line, approve change orders, and track the invoice to paid.",
    landing: {
      heroEyebrow: "From venue walkthrough to final invoice",
      heroImage: {
        src: "/marketing/solutions/events-rentals/hero-66a3280a.jpg",
        alt: "A woman arranging a floral centerpiece on a reception table.",
        width: 3200,
        height: 2134,
        objectPosition: "50% 35%",
        creditUrl:
          "https://www.pexels.com/photo/a-woman-in-traditional-clothing-setting-up-a-table-14581440/",
      },
      heroCardSide: "right",
      subhead:
        "Take the date, venue, duration, and budget on one inquiry, price services and rentals line by line, and carry the approved event through to payment.",
      linkCardsHeading: "Everything around the event.",
      linkCardsIntro:
        "The pieces an event team actually touches, from the first inquiry to the final payment.",
      linkCards: [
        {
          icon: ClipboardList,
          title: "Inquiries",
          body: "Custom forms collect the date, venue, duration, budget, and reference files before you price. Guest count is a Pro and Business field.",
          href: "/features/inquiries",
          linkLabel: "Learn more",
        },
        {
          icon: FileText,
          title: "Quotes",
          body: "Price AV, lighting, rentals, and setup on their own lines, send a secure link, and keep every revision on record.",
          href: "/features/quotes",
          linkLabel: "Learn more",
        },
        {
          icon: ReceiptText,
          title: "Invoices",
          body: "Invoice the approved event, record deposits and final payments, and track what's still outstanding.",
          href: "/features/invoices",
          linkLabel: "Learn more",
        },
      ],
      workflowHeading: "From venue brief to final payment.",
      workflowIntro:
        "A $12,500 full-production event stays on one record from inquiry to final payment. Every stage below uses the same event — nothing is retyped.",
      workflowSteps: [
        {
          id: "inquiry",
          title: "The date arrives first",
          body: "The inquiry captures the event date, venue, duration, guest count, budget, and reference files. Guest count is the fourth starter custom field, so Free's three-field limit leaves it off.",
          points: [
            "Date, venue, and duration",
            "Guest count is field four",
            "Free keeps three custom fields",
          ],
          href: "/features/inquiries",
          linkLabel: "Explore inquiries",
          mock: "inquiry",
        },
        {
          id: "quote",
          title: "Price the services from the facts",
          body: "Build the $12,500 quote from stage, AV, rentals, setup, and coordination. Start from an AI draft or your quote library and adjust every line. Free includes about 10 AI drafts a month.",
          inlineLink: { text: "AI draft", href: "/features/ai" },
          points: [
            "Services and quantities",
            "Quote library or custom lines",
            "Expiry date you control",
          ],
          href: "/features/quotes",
          linkLabel: "Explore quotes",
          mock: "quote",
        },
        {
          id: "send",
          title: "The organizer responds from a link",
          body: "Email the quote or paste its secure link into chat. The organizer opens it on any device, with no account, and can accept, decline, or request changes.",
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
          body: "Each view updates the timestamp and notifies you. Follow-up tasks with due dates keep the event visible; Pro and Business can send automatic follow-up emails.",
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
          title: "The approved event becomes an invoice",
          body: "The accepted quote becomes an invoice without retyping the services. Record each payment by hand as it arrives and the status follows.",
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
      proofHeading: "Built for the run sheet.",
      proofIntro:
        "Guest counts, services, and change orders stay on the event record from first inquiry to final payment.",
      proofFacts: [
        {
          value: "4 fields",
          label: "On the event starter form",
          description:
            "Date, venue, duration, and guest count. Free covers three custom fields per service, so guest count needs Pro.",
        },
        {
          value: "Deposits",
          label: "Recorded as manual payments",
          description:
            "Log each payment by hand and the invoice shows the remaining balance.",
        },
        {
          value: "One record",
          label: "From inquiry to settlement",
          description:
            "Services, change requests, and approvals stay on the same event.",
        },
      ],
      sample: {
        customer: "Corporate Event",
        initials: "CE",
        project: "Full Production",
        quoteNumber: "Q-5210",
        invoiceNumber: "INV-5210",
        total: "$12,500",
        lineItems: [
          { label: "Stage & backdrop", value: "$4,500" },
          { label: "AV & lighting", value: "$3,800" },
          { label: "Furniture rental", value: "$2,200" },
          { label: "Setup & teardown", value: "$1,200" },
          { label: "On-site coordination", value: "$800" },
        ],
        inquiryFields: [
          { label: "Date", value: "October 24" },
          { label: "Venue", value: "Grand Hall" },
          { label: "Duration", value: "Full day" },
          { label: "Guests", value: "180" },
        ],
        attachmentLabel: "Reference files",
        attachmentCount: "3 attached",
        attachmentTiles: ["Floorplan", "Run sheet", "Layout"],
        attachmentSummary: "Budget $10–15k · 3 files",
        quoteFooter: "Secure link · services and terms",
        followUpTitle: "Follow up on event quote",
        followUpMessage:
          "Hi team — just checking in on the event quote. Happy to walk through the services.",
        paymentMethod: "Bank transfer",
      },
    },
  },
};
