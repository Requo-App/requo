"use client";

import { createContext, useContext, type ReactNode } from "react";

import {
  DEFAULT_LOGO_MODE,
  DEFAULT_PRODUCT_NAME,
} from "@/lib/config/public";

/**
 * Build-time defaults used when this provider is absent (e.g. a standalone
 * render). Server components pass the resolved runtime identity instead; see
 * `app/layout.tsx`. Client components must not import `lib/config` directly.
 */
export type BrandIdentity = {
  productName: string;
  logoMode: "glyph" | "none" | "image";
  logoUrl: string | null;
  subtitle: string | null;
};

const buildTimeName =
  process.env.NEXT_PUBLIC_REQUO_PRODUCT_NAME?.trim() || DEFAULT_PRODUCT_NAME;

const defaultBrand: BrandIdentity = {
  productName: buildTimeName,
  logoMode: buildTimeName === DEFAULT_PRODUCT_NAME ? DEFAULT_LOGO_MODE : "none",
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
