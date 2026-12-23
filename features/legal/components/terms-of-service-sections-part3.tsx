/** Terms sections part 3: ownership through changes and contact. */
/** Terms of Service document sections (content data for LegalDocumentPage). */

import { getLegalConfig } from "@/features/legal/config";
import {
  type LegalDocumentSection,
  LegalParagraph,
} from "@/features/legal/components/legal-document-page";

export function getTermsSectionsPart3(): LegalDocumentSection[] {
  const legalConfig = getLegalConfig();
  return [
  {
    id: "ownership",
    legacyIds: ["feedback"],
    title: "10. Intellectual Property",
    content: (
      <>
        <LegalParagraph>
          The Service, including its software, design, trademarks, documentation,
          and other materials provided by Requo, is owned by Requo or its
          licensors and is protected by intellectual property laws. Except for
          the limited rights granted in these Terms, we reserve all rights.
        </LegalParagraph>
        <LegalParagraph>
          Subject to these Terms, we grant you a limited, non-exclusive,
          non-transferable, revocable right to access and use the Service for
          your internal business purposes during your subscription. You may not
          sublicense, resell, or make the Service available to third parties
          except as permitted by these Terms.
        </LegalParagraph>
        <LegalParagraph>
          If you provide suggestions or feedback, you grant us a royalty-free
          right to use it to improve the Service without compensation or
          obligation to you. We will not identify you as the source without your
          permission.
        </LegalParagraph>
      </>
    ),
  },
  {
    id: "disclaimers",
    title: "11. Disclaimers",
    content: (
      <>
        <LegalParagraph>
          To the maximum extent permitted by law, the Service is provided
          &quot;as is&quot; and &quot;as available.&quot; Requo disclaims all
          warranties of any kind, whether express, implied, statutory, or
          otherwise, including implied warranties of merchantability, fitness for
          a particular purpose, title, and non-infringement.
        </LegalParagraph>
        <LegalParagraph>
          We do not warrant that the Service will meet your requirements, be
          uninterrupted, secure, or error-free, or produce any particular
          business result. Some jurisdictions do not allow the exclusion of
          certain warranties, so some of these exclusions may not apply to you.
        </LegalParagraph>
      </>
    ),
  },
  {
    id: "liability",
    title: "12. Limitation Of Liability",
    content: (
      <>
        <LegalParagraph>
          To the maximum extent permitted by law, Requo and its affiliates,
          officers, directors, employees, agents, suppliers, and licensors will
          not be liable for indirect, incidental, special, consequential,
          exemplary, or punitive damages, or for loss of profits, revenues,
          goodwill, data, or business opportunities, arising out of or relating
          to the Service or these Terms.
        </LegalParagraph>
        <LegalParagraph>
          To the maximum extent permitted by law, Requo&apos;s aggregate
          liability arising out of or relating to the Service or these Terms will
          not exceed the greater of (a) the total amount you paid to Requo for
          the Service during the twelve months preceding the event giving rise to
          the claim, or (b) one hundred U.S. dollars (US$100). If you have not
          paid any amounts to Requo, our total liability will not exceed US$100.
        </LegalParagraph>
        <LegalParagraph>
          Nothing in these Terms limits liability that cannot be limited by
          applicable law.
        </LegalParagraph>
      </>
    ),
  },
  {
    id: "indemnity",
    title: "13. Indemnity",
    content: (
      <>
        <LegalParagraph>
          You agree to defend, indemnify, and hold harmless Requo, its affiliates,
          and their respective officers, directors, employees, agents, suppliers,
          and licensors from claims, losses, liabilities, damages, judgments, and
          expenses (including reasonable attorneys&apos; fees) arising out of or
          related to your use of the Service, Your Content, your violation of
          these Terms, or your violation of law or the rights of another person
          or entity.
        </LegalParagraph>
        <LegalParagraph>
          We will notify you of a covered claim and may participate in the
          defense. You may not settle a claim in a way that admits our fault or
          imposes obligations on us without our prior written consent.
        </LegalParagraph>
      </>
    ),
  },
  {
    id: "governing-law",
    title: "14. Governing Law",
    content: (
      <>
        <LegalParagraph>
          These Terms and any dispute arising out of or relating to them or the
          Service will be governed by {legalConfig.governingLaw}, without regard
          to conflict of law principles.
        </LegalParagraph>
        <LegalParagraph>
          Any dispute, claim, or controversy arising out of or relating to these
          Terms or the Service will be brought exclusively in{" "}
          {legalConfig.venue}, and you consent to the personal jurisdiction and
          venue of those courts.
        </LegalParagraph>
      </>
    ),
  },
  {
    id: "changes-and-contact",
    title: "15. Changes And Contact",
    content: (
      <>
        <LegalParagraph>
          We may update these Terms from time to time. We will post the updated
          version on this page and update the effective date. If we make material
          changes, we will provide reasonable notice by email, in-product notice,
          or another reasonable method where required. By continuing to use the
          Service after the updated Terms take effect, you agree to the revised
          Terms. If you do not agree, stop using the Service and cancel your
          subscription.
        </LegalParagraph>
        <LegalParagraph>
          These Terms, together with the Privacy Policy, Refund Policy, and other
          policies referenced here, form the entire agreement between you and
          Requo regarding the Service, unless you have a separate written
          agreement with us. If any provision is found unenforceable, the
          remaining provisions will remain in effect. Our failure to enforce a
          provision is not a waiver.
        </LegalParagraph>
        <LegalParagraph>
          Questions about these Terms:{" "}
          <a href={`mailto:${legalConfig.supportEmail}`}>
            {legalConfig.supportEmail}
          </a>{" "}
          or{" "}
          <a href={`mailto:${legalConfig.privacyEmail}`}>
            {legalConfig.privacyEmail}
          </a>
          , or by mail at {legalConfig.address}.
        </LegalParagraph>
      </>
    ),
  },
  ];
}
