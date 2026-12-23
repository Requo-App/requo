import { getLegalConfig } from "@/features/legal/config";
import { LegalDocumentPage } from "@/features/legal/components/legal-document-page";

import { getTermsSections } from "./terms-of-service-sections";

export function TermsOfServicePage() {
  const legalConfig = getLegalConfig();

  return (
    <LegalDocumentPage
      content={getTermsSections()}
      effectiveDate={legalConfig.effectiveDate}
      title="Terms of Service"
    />
  );
}
