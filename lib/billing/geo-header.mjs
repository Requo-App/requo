export const DEFAULT_GEO_COUNTRY_HEADER = "cf-ipcountry";

/**
 * Resolves the HTTP header carrying the visitor's ISO country code.
 * Cloudflare's `cf-ipcountry` is the default; `GEO_COUNTRY_HEADER` is the sole
 * override for other proxies.
 *
 * @param {Record<string, string | undefined>} [env]
 * @returns {string}
 */
export function resolveGeoCountryHeader(env = process.env) {
  const configured = env?.GEO_COUNTRY_HEADER;
  return (typeof configured === "string" ? configured.trim() : "") || DEFAULT_GEO_COUNTRY_HEADER;
}
