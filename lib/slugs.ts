export const publicSlugMaxLength = 64;
export const generatedPublicSlugMaxLength = 48;
export const publicSlugPattern = "[a-z0-9-]+";
export const publicSlugRegex = /^[a-z0-9-]+$/;

const slugAlphabet = "abcdefghijklmnopqrstuvwxyz0123456789";

export function normalizePublicSlugInput(value: string) {
  return value.trim().toLowerCase();
}

export function slugifyPublicName(
  value: string,
  {
    fallback = "item",
    maxLength = generatedPublicSlugMaxLength,
  }: {
    fallback?: string;
    maxLength?: number;
  } = {},
) {
  const sanitize = (input: string) =>
    normalizePublicSlugInput(input)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, maxLength)
      .replace(/^-+|-+$/g, "");

  const normalized = sanitize(value);
  if (normalized) return normalized;

  // The fallback goes through the same pipeline: an arbitrary fallback must
  // not break the slug shape or the length bound the caller asked for.
  const sanitizedFallback = sanitize(fallback);
  return sanitizedFallback || "item".slice(0, Math.max(1, maxLength));
}

export function createRandomSlugSuffix(length = 5) {
  const values = crypto.getRandomValues(new Uint8Array(length));

  return Array.from(values, (value) => slugAlphabet[value % slugAlphabet.length]).join(
    "",
  );
}

export function appendRandomSlugSuffix(
  baseSlug: string,
  {
    fallback = "item",
    maxLength = publicSlugMaxLength,
    suffixLength = 5,
  }: {
    fallback?: string;
    maxLength?: number;
    suffixLength?: number;
  } = {},
) {
  const suffix = createRandomSlugSuffix(suffixLength);
  // Requires suffixLength + 2 <= maxLength so at least one base char fits.
  const maxBaseLength = Math.max(1, maxLength - suffix.length - 1);
  // Sanitize like slugifyPublicName: an arbitrary base or fallback
  // (whitespace, invalid characters, overlong) must not leak into the
  // result or break the length bound. Identity for valid slugs.
  const sanitizeToBaseBudget = (input: string) =>
    normalizePublicSlugInput(input)
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, maxBaseLength)
      .replace(/^-+|-+$/g, "");

  const trimmedBase = sanitizeToBaseBudget(baseSlug);
  const effectiveBase =
    trimmedBase || sanitizeToBaseBudget(fallback) || "x";

  return `${effectiveBase}-${suffix}`;
}
