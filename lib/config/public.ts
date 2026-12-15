/**
 * Client-safe build-time defaults. These mirror the checked-in Cloud defaults
 * in `config/defaults.json`; client components must not import the server-only
 * config loader. Runtime identity is passed in by `BrandProvider`.
 */
import defaults from "../../config/defaults.json";

export const DEFAULT_PRODUCT_NAME: string = defaults.identity.productName;
export const DEFAULT_LOGO_MODE: "glyph" | "none" | "image" =
  defaults.identity.logoMode as "glyph" | "none" | "image";
