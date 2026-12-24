import type { Metadata } from "next";
import { deferToRuntimeConfig } from "@/lib/config/runtime-config-rendering";

import { ErrorState } from "@/components/shared/error-state";
import { getProductName } from "@/lib/config/identity";

export async function generateMetadata(): Promise<Metadata> {
  await deferToRuntimeConfig();
  return {
    title: { absolute: `Page not found · ${getProductName()}` },
    robots: { index: false, follow: false },
  };
}

export default function NotFound() {
  return <ErrorState layout="page" variant="not-found" />;
}
