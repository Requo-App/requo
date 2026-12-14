/** Terms sections part 2: user content through availability. */
/** Terms of Service document sections (content data for LegalDocumentPage). */
import Link from "next/link";

import { legalConfig } from "@/features/legal/config";
import {
  type LegalDocumentSection,
  LegalParagraph,
} from "@/features/legal/components/legal-document-page";

export const termsSectionsPart2: LegalDocumentSection[] = [
  {
    id: "user-content",
    legacyIds: ["public-pages"],
    title: "5. Your Content And Public Pages",
    content: (
      <>
        <LegalParagraph>
          You retain ownership of the content you submit to the Service,
          including business information, inquiries, quotes, invoices, files, and
          other materials (&quot;Your Content&quot;). You grant Requo a limited,
          non-exclusive, worldwide, royalty-free license to host, store, process,
          transmit, display, and deliver Your Content as needed to provide the
          Service to you and your customers.
        </LegalParagraph>
        <LegalParagraph>
          You represent that you have the rights, notices, consents, and
          permissions needed to submit Your Content and to send communications
          through the Service, and that Your Content and communications are
          accurate and lawful.
        </LegalParagraph>
        <LegalParagraph>
          Public inquiry pages, forms, and quote links are accessible to anyone
          who has the link. You control what you publish and who you share links
          with. Do not publish confidential information or collect sensitive
          personal information through public pages without appropriate
          safeguards and notices.
        </LegalParagraph>
        <LegalParagraph>
          We may remove content that violates these Terms or applicable law, or
          that creates a security or legal risk.
        </LegalParagraph>
      </>
    ),
  },
  {
    id: "ai-features",
    title: "6. AI Features",
    content: (
      <>
        <LegalParagraph>
          AI features are assistive tools. Outputs may be incomplete, inaccurate,
          or unsuitable for your use case, and you are responsible for reviewing
          them before you rely on them, send them, or act on them. Do not treat
          AI output as legal, financial, compliance, or other professional
          advice.
        </LegalParagraph>
        <LegalParagraph>
          Do not submit sensitive personal, financial, health, or confidential
          information to AI features unless it is necessary and permitted for
          your use. Some AI actions require confirmation before they create or
          change records or send customer-facing content; do not bypass those
          controls.
        </LegalParagraph>
        <LegalParagraph>
          We may process AI inputs through third-party providers. See our{" "}
          <Link href="/privacy">Privacy Policy</Link> and{" "}
          <Link href="/subprocessors">Subprocessors</Link> page for more
          information.
        </LegalParagraph>
      </>
    ),
  },
  {
    id: "fees",
    title: "7. Plans, Billing, And Refunds",
    content: (
      <>
        <LegalParagraph>
          Paid plans are billed monthly or yearly at the prices shown at
          checkout. Card, Google Pay, and Apple Pay subscriptions renew
          automatically at the end of each billing period unless you cancel
          before the renewal date, and you authorize our payment provider to
          charge your payment method for each renewal. QR Ph payments from{" "}
          {legalConfig.qrPaymentCountry} are one-time: they do not renew, and
          access runs to the end of the prepaid term.
        </LegalParagraph>
        <LegalParagraph>
          Card, Google Pay, and Apple Pay payments are processed by{" "}
          {legalConfig.paymentProvider}, our merchant of record. USD is the base
          billing currency; {legalConfig.paymentProvider} may display a
          local-currency amount at checkout for convenience. QR Ph payments are
          processed by {legalConfig.qrPaymentProvider} as a payment gateway, and
          the PHP amount shown at checkout is the final amount. We do not collect
          or store full payment card details.
        </LegalParagraph>
        <LegalParagraph>
          You may cancel a card subscription at any time through the{" "}
          {legalConfig.paymentProvider} customer portal linked from your billing
          settings. After cancellation, you retain access to paid features until
          the end of the current billing period, after which the business reverts
          to the free plan. A QR Ph payment has nothing to cancel; access ends
          with the prepaid term. Refunds are subject to our{" "}
          <Link href="/refund-policy">Refund Policy</Link>, and cancellation does
          not by itself entitle you to a refund.
        </LegalParagraph>
        <LegalParagraph>
          We may change plan pricing. If we increase the price of a plan you are
          subscribed to, we will provide reasonable advance notice before the
          change takes effect on your next renewal. If a payment fails or remains
          overdue, we may suspend paid features or downgrade the business.
        </LegalParagraph>
      </>
    ),
  },
  {
    id: "third-party-services",
    title: "8. Third-Party Services",
    content: (
      <>
        <LegalParagraph>
          The Service may link to or work with third-party services, such as
          payment processing, email delivery, optional sign-in, AI providers, and
          customer support tools. Their terms and privacy policies apply to your
          use of them, and we are not responsible for their acts or omissions.
        </LegalParagraph>
        <LegalParagraph>
          When you connect or use a third-party service, you authorize us to
          share the information needed for that integration. Disconnecting the
          integration stops future sharing but does not delete information the
          third party already holds.
        </LegalParagraph>
      </>
    ),
  },
  {
    id: "availability",
    legacyIds: ["suspension", "force-majeure", "data-export-commitment"],
    title: "9. Availability, Suspension, And Termination",
    content: (
      <>
        <LegalParagraph>
          We may modify, suspend, or discontinue all or part of the Service,
          including features, integrations, and plans. We do not guarantee that
          the Service will be uninterrupted, timely, secure, or error-free.
        </LegalParagraph>
        <LegalParagraph>
          We may suspend or terminate your access if you violate these Terms,
          fail to pay applicable fees, create a security or legal risk, or if
          suspension is needed to protect the Service or others. Where
          reasonable, we will provide notice and an opportunity to remedy the
          issue.
        </LegalParagraph>
        <LegalParagraph>
          You may stop using the Service at any time and delete your account or
          business using the available tools. Deletion may not be immediate in
          backups and operational logs. Export inquiries and quotes to CSV before
          deleting an account or business; we do not promise a post-termination
          export window.
        </LegalParagraph>
        <LegalParagraph>
          When these Terms end, your right to use the Service ends. Provisions
          that by their nature should survive, including intellectual property,
          disclaimers, limitation of liability, indemnity, and governing law,
          will survive.
        </LegalParagraph>
      </>
    ),
  },
];
