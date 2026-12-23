import countryToCurrency from "country-to-currency";
import currencyCodes from "currency-codes";
import countries from "i18n-iso-countries";
import englishCountryLocale from "i18n-iso-countries/langs/en.json";

countries.registerLocale(englishCountryLocale);

const currencyCodeAliases: Record<string, string> = {
  VED: "VES",
};
const countryCurrencyMap = countryToCurrency as Record<string, string>;

export type BusinessCountryOption = {
  code: string;
  label: string;
  flag: string;
  currencyCode: string;
};

export type BusinessCurrencyOption = {
  code: string;
  name: string;
  label: string;
};

export function normalizeBusinessCountryCode(value: string) {
  return value.trim().toUpperCase();
}

export function normalizeBusinessCurrencyCode(value: string) {
  const normalizedValue = value.trim().toUpperCase();

  return currencyCodeAliases[normalizedValue] ?? normalizedValue;
}

function getSupportedCurrencyCodes() {
  const fallbackCodes = currencyCodes.data.map((entry) => entry.code);
  const runtimeCodes =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("currency")
      : fallbackCodes;

  return new Set(
    runtimeCodes.map((code) => normalizeBusinessCurrencyCode(code)),
  );
}

const supportedCurrencyCodes = getSupportedCurrencyCodes();

export function getCountryFlagEmoji(countryCode: string) {
  const normalizedCountryCode = normalizeBusinessCountryCode(countryCode);

  if (!/^[A-Z]{2}$/.test(normalizedCountryCode)) {
    return "";
  }

  return Array.from(normalizedCountryCode)
    .map((letter) => String.fromCodePoint(letter.charCodeAt(0) + 127397))
    .join("");
}

export function resolveCurrencyForCountry(countryCode: string) {
  const normalizedCountryCode = normalizeBusinessCountryCode(countryCode);
  const mappedCurrencyCode = countryCurrencyMap[normalizedCountryCode];

  if (typeof mappedCurrencyCode !== "string") {
    return null;
  }

  const normalizedCurrencyCode =
    normalizeBusinessCurrencyCode(mappedCurrencyCode);

  return supportedCurrencyCodes.has(normalizedCurrencyCode)
    ? normalizedCurrencyCode
    : null;
}

const currencyOptionMap = new Map<string, BusinessCurrencyOption>();

for (const currencyEntry of currencyCodes.data) {
  const normalizedCurrencyCode = normalizeBusinessCurrencyCode(
    currencyEntry.code,
  );

  if (
    !supportedCurrencyCodes.has(normalizedCurrencyCode) ||
    currencyOptionMap.has(normalizedCurrencyCode)
  ) {
    continue;
  }

  currencyOptionMap.set(normalizedCurrencyCode, {
    code: normalizedCurrencyCode,
    name: currencyEntry.currency,
    label: `${normalizedCurrencyCode} · ${currencyEntry.currency}`,
  });
}

// country-to-currency can map a country to a newer ISO 4217 code that the
// currency-codes snapshot does not know yet (for example XCG). Keep those
// country currencies selectable instead of leaving them without an option.
const currencyDisplayNames = new Intl.DisplayNames(["en"], {
  type: "currency",
});

for (const mappedCurrencyCode of Object.values(countryCurrencyMap)) {
  const normalizedCurrencyCode =
    normalizeBusinessCurrencyCode(mappedCurrencyCode);

  if (
    !supportedCurrencyCodes.has(normalizedCurrencyCode) ||
    currencyOptionMap.has(normalizedCurrencyCode)
  ) {
    continue;
  }

  const name =
    currencyDisplayNames.of(normalizedCurrencyCode) ?? normalizedCurrencyCode;

  currencyOptionMap.set(normalizedCurrencyCode, {
    code: normalizedCurrencyCode,
    name,
    label: `${normalizedCurrencyCode} · ${name}`,
  });
}

export const businessCurrencyOptions = Array.from(currencyOptionMap.values()).sort(
  (leftOption, rightOption) =>
    leftOption.code.localeCompare(rightOption.code),
);

const countryOptionMap = new Map<string, BusinessCountryOption>();
const countryNames = countries.getNames("en");

for (const [countryCode, label] of Object.entries(countryNames)) {
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    continue;
  }

  const resolvedCurrencyCode = resolveCurrencyForCountry(countryCode);

  if (!resolvedCurrencyCode) {
    continue;
  }

  countryOptionMap.set(countryCode, {
    code: countryCode,
    label,
    flag: getCountryFlagEmoji(countryCode),
    currencyCode: resolvedCurrencyCode,
  });
}

export const businessCountryOptions = Array.from(countryOptionMap.values()).sort(
  (leftOption, rightOption) => leftOption.label.localeCompare(rightOption.label),
);

export function isSupportedBusinessCountryCode(value: string) {
  return countryOptionMap.has(normalizeBusinessCountryCode(value));
}

/**
 * Best-effort country guess from browser language tags ("en-PH" → "PH").
 * Used only as a preselect fallback when server geo-detection has no
 * country; the first supported region in the list wins.
 */
export function detectBrowserCountryCode(
  languages: readonly string[],
): string | null {
  for (const language of languages) {
    const region = language.split("-").at(-1)?.trim().toUpperCase();
    if (region && region.length === 2 && isSupportedBusinessCountryCode(region)) {
      return region;
    }
  }

  return null;
}

export function isSupportedBusinessCurrencyCode(value: string) {
  return currencyOptionMap.has(normalizeBusinessCurrencyCode(value));
}

export function getBusinessCountryOption(countryCode: string | null | undefined) {
  if (!countryCode) {
    return null;
  }

  return countryOptionMap.get(normalizeBusinessCountryCode(countryCode)) ?? null;
}

export function getBusinessCurrencyOption(
  currencyCode: string | null | undefined,
) {
  if (!currencyCode) {
    return null;
  }

  return (
    currencyOptionMap.get(normalizeBusinessCurrencyCode(currencyCode)) ?? null
  );
}
