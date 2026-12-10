/** Quote schema shared helpers: currency-string-to-cents coercion. */

export function currencyStringToCents(value: unknown) {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return value;
    }

    return Math.round(value * 100);
  }

  if (typeof value !== "string") {
    return value;
  }

  const normalized = value.trim().replace(/,/g, "");

  if (!normalized) {
    // A blank price is a zero price. The editor renders a $0 line item as an
    // empty input, and the AI draft flow produces deliberately unpriced items,
    // so rejecting the blank here would make those quotes unsaveable.
    return 0;
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return Number.NaN;
  }

  const parsed = Number(normalized);

  if (!Number.isFinite(parsed)) {
    return Number.NaN;
  }

  return Math.round(parsed * 100);
}
