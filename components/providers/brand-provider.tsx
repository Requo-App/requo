"use client";

import { createContext, useContext, type ReactNode } from "react";

import {
  DEFAULT_LOGO_MODE,
  DEFAULT_PRODUCT_NAME,
} from "@/lib/config/public";

/**
 * Defaults used when this provider is absent (e.g. a standalone render).
 * Server components pass the resolved runtime identity instead; see
 * `app/layout.tsx`. Client components must not import `lib/config` directly.
 */
export type BrandIdentity = {
  productName: string;
  logoMode: "glyph" | "none" | "image";
  logoUrl: string | null;
  subtitle: string | null;
};

const defaultBrand: BrandIdentity = {
  productName: DEFAULT_PRODUCT_NAME,
  logoMode: DEFAULT_LOGO_MODE,
  logoUrl: null,
  subtitle: "Service workflow",
};

const BrandContext = createContext<BrandIdentity>(defaultBrand);

export function BrandProvider({
  value,
  children,
}: {
  value: BrandIdentity;
  children: ReactNode;
}) {
  return <BrandContext.Provider value={value}>{children}</BrandContext.Provider>;
}

export function useBrand(): BrandIdentity {
  return useContext(BrandContext);
}
