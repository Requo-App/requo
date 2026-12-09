import type { Metadata } from "next";

import { getProductName } from "@/lib/config/identity";
import { createNoIndexMetadata } from "@/lib/seo/site";

export const metadata: Metadata = createNoIndexMetadata({
  absoluteTitle: "Account access",
  description: `Authentication and account recovery pages for ${getProductName()} users.`,
});

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <div className="min-h-dvh">{children}</div>;
}
