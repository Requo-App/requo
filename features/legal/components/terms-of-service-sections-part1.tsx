/** Terms sections part 1: acceptance through prohibited use. */
/** Terms of Service document sections (content data for LegalDocumentPage). */

import { getLegalConfig } from "@/features/legal/config";
import {
  type LegalDocumentSection,
  LegalList,
  LegalParagraph,
} from "@/features/legal/components/legal-document-page";

export function getTermsSectionsPart1(): LegalDocumentSection[] {
  const legalConfig = getLegalConfig();
  return [
  {
    id: "acceptance",
    legacyIds: ["eligibility"],
    title: "1. Agreement And Eligibility",
    content: (
      <>
        <LegalParagraph>
          These Terms of Service (&quot;Terms&quot;) are a binding agreement
          between you and Requo (&quot;Requo,&quot; &quot;we,&quot;
          &quot;us,&quot; or &quot;our&quot;) governing your access to and use
          of the Requo website, application, public inquiry pages, public quote
          links, and related communications at{" "}
          <a href={legalConfig.domain}>{legalConfig.domain}</a> (the
          &quot;Service&quot;).
        </LegalParagraph>
        <LegalParagraph>
          By creating an account, using the Service, or accepting these Terms,
          you agree to these Terms. If you use Requo on behalf of a business or
          other organization, you represent that you have authority to bind that
          entity, and &quot;you&quot; includes that entity.
        </LegalParagraph>
        <LegalParagraph>
          You may use the Service only if you are legally capable of entering
          into a binding agreement. If you do not agree to these Terms, do not
          use the Service. If you access a public inquiry page or quote link,
          these Terms apply to your use of that page or link, along with any
          terms provided by the business operating it.
        </LegalParagraph>
      </>
    ),
  },
  {
    id: "accounts",
    legacyIds: ["businesses"],
    title: "2. Accounts And Businesses",
    content: (
      <>
        <LegalParagraph>
          You must provide accurate account information, keep your login
          credentials secure, and promptly notify us of unauthorized access. You
          are responsible for activity under your account.
        </LegalParagraph>
        <LegalParagraph>
          A business owner controls its Requo workspace, including membership,
          roles, and access to business data. Members may access and use business
          data according to the permissions the owner grants. The business is
          responsible for its members and for obtaining any notices, consents,
          and permissions required for its use of Requo and its customer
          communications.
        </LegalParagraph>
        <LegalParagraph>
          We may suspend or limit access to an account or business if we believe
          it presents a security, legal, or abuse risk, or if these Terms are
          violated.
        </LegalParagraph>
      </>
    ),
  },
  {
    id: "the-service",
    legacyIds: ["permitted-use"],
    title: "3. The Service",
    content: (
      <>
        <LegalParagraph>
          Requo helps service businesses receive and manage inquiries, prepare
          and share quotes, follow up with customers, issue invoices, and record
          payments received outside Requo.
        </LegalParagraph>
        <LegalParagraph>
          <strong>Requo does not process payments.</strong> We do not hold funds,
          act as a payment processor or merchant of record for your customer
          payments, or guarantee payment. Payment records are owner-entered
          records of funds received elsewhere, and invoices are requests for
          payment.
        </LegalParagraph>
        <LegalParagraph>
          Businesses remain responsible for their services, pricing, quotes,
          invoices, taxes, customer communications, and compliance with the laws
          that apply to them. Templates, analytics, and AI suggestions are tools,
          not professional advice.
        </LegalParagraph>
        <LegalParagraph>
          We offer a free plan and paid plans. Current features, limits, and
          pricing are described on our pricing page and at checkout.
        </LegalParagraph>
      </>
    ),
  },
  {
    id: "prohibited-use",
    title: "4. Acceptable Use",
    content: (
      <>
        <LegalParagraph>You agree not to:</LegalParagraph>
        <LegalList
          items={[
            "Use the Service in violation of applicable law or to infringe the rights of others.",
            "Submit or send unlawful, harmful, fraudulent, misleading, or abusive content, or send spam or unsolicited communications.",
            "Collect or submit personal information without the notices, consents, and permissions required by law.",
            "Upload malware or interfere with the security, integrity, or availability of the Service.",
            "Attempt to access another account, business, or system without authorization, or probe, scan, or test the Service for vulnerabilities.",
            "Reverse engineer, copy, scrape, resell, rent, or time-share the Service, or evade usage limits.",
            "Use AI features to create unlawful, deceptive, or harmful content, or to make decisions that require human judgment.",
            "Impersonate another person or misrepresent your affiliation with a business.",
          ]}
        />
        <LegalParagraph>
          We may investigate suspected violations and suspend or terminate access
          as described in section 9.
        </LegalParagraph>
      </>
    ),
  },
  ];
}
