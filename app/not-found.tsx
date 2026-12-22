import type { Metadata } from "next";

import { ErrorState } from "@/components/shared/error-state";
import { getProductName } from "@/lib/config/identity";

export const metadata: Metadata = {
  title: { absolute: `Page not found · ${getProductName()}` },
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return <ErrorState layout="page" variant="not-found" />;
}
