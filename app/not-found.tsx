import type { Metadata } from "next";
import { connection } from "next/server";

import { ErrorState } from "@/components/shared/error-state";
import { getProductName } from "@/lib/config/identity";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return {
    title: { absolute: `Page not found · ${getProductName()}` },
    robots: { index: false, follow: false },
  };
}

export default function NotFound() {
  return <ErrorState layout="page" variant="not-found" />;
}
