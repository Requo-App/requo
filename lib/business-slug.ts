const ACTIVE_BUSINESS_SLUG_PATTERN = /^[a-z0-9-]{1,120}$/;

export function isValidActiveBusinessSlug(value: unknown): value is string {
  return (
    typeof value === "string" &&
    ACTIVE_BUSINESS_SLUG_PATTERN.test(value) &&
    value !== "-" &&
    !value.startsWith("-") &&
    !value.endsWith("-")
  );
}
