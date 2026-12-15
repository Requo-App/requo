import { legalConfig } from "@/features/legal/config";
import { LegalDocumentPage } from "@/features/legal/components/legal-document-page";

import { termsSections } from "./terms-of-service-sections";

export function TermsOfServicePage() {
  return (
    <LegalDocumentPage
      content={termsSections}
      effectiveDate={legalConfig.effectiveDate}
      title="Terms of Service"
    />
  );
}
