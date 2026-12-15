/**
 * Contact-method catalogues and handle normalization: editable vs
 * submission values, social-host canonicalization, and URL extraction.
 */

export const inquiryContactMethods = [
  "email",
  "phone",
  "facebook",
  "instagram",
  "whatsapp",
  "other",
] as const;

export type InquiryContactMethod = (typeof inquiryContactMethods)[number];

export const inquiryContactMethodLabels: Record<InquiryContactMethod, string> = {
  email: "Email",
  phone: "Phone",
  facebook: "Facebook",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  other: "Other",
};

const inquirySocialContactMeta = {
  facebook: {
    canonicalHost: "facebook.com",
    domains: ["facebook.com", "www.facebook.com", "m.facebook.com", "fb.com", "www.fb.com"],
    prefix: "facebook.com/",
  },
  instagram: {
    canonicalHost: "instagram.com",
    domains: ["instagram.com", "www.instagram.com"],
    prefix: "instagram.com/",
  },
} as const satisfies Partial<
  Record<
    InquiryContactMethod,
    {
      canonicalHost: string;
      domains: readonly string[];
      prefix: string;
    }
  >
>;

export function getInquiryContactHandleUrlPrefix(
  method: InquiryContactMethod,
) {
  return inquirySocialContactMeta[method as keyof typeof inquirySocialContactMeta]
    ?.prefix;
}

function parseContactHandleUrl(value: string) {
  const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(value)
    ? value
    : `https://${value}`;

  try {
    return new URL(candidate);
  } catch {
    return null;
  }
}

function safeDecodePathname(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function normalizeInquiryContactHandleEditableValue(
  method: InquiryContactMethod,
  value: string,
) {
  const trimmedValue = value.trim();
  const socialMeta =
    inquirySocialContactMeta[method as keyof typeof inquirySocialContactMeta];

  if (!trimmedValue || !socialMeta) {
    return trimmedValue;
  }

  const withoutHandleMarker = trimmedValue.replace(/^@+/, "").replace(/^\/+/, "");
  const parsedUrl = parseContactHandleUrl(withoutHandleMarker);
  const hostName = parsedUrl?.hostname.toLowerCase();

  if (
    !parsedUrl ||
    !hostName ||
    !socialMeta.domains.some((domain) => domain === hostName)
  ) {
    return withoutHandleMarker;
  }

  return safeDecodePathname(parsedUrl.pathname)
    .split("/")
    .filter(Boolean)
    .join("/")
    .replace(/^@+/, "");
}

export function normalizeInquiryContactHandleSubmissionValue(
  method: InquiryContactMethod,
  value: string,
) {
  const socialMeta =
    inquirySocialContactMeta[method as keyof typeof inquirySocialContactMeta];
  const editableValue = normalizeInquiryContactHandleEditableValue(method, value);

  if (!editableValue || !socialMeta) {
    return editableValue;
  }

  // A foreign-host URL pasted into a social field survives editable
  // normalization verbatim (it is not this method's handle to rewrite).
  // Prefixing the canonical host would nest two schemes
  // ("https://instagram.com/https://facebook.com/…"), so pass it through.
  if (editableValue.includes("://")) {
    return editableValue;
  }

  return `https://${socialMeta.canonicalHost}/${editableValue}`;
}

/**
 * Canonical profile URL for a stored contact handle, or null.
 *
 * Social handles are persisted as canonical URLs (see
 * `normalizeInquiryContactHandleSubmissionValue`), so they must not be
 * prefixed a second time — that produced links like
 * `https://facebook.com/https://facebook.com/…`.
 */
export function getInquiryContactHandleUrl(
  method: InquiryContactMethod,
  handle: string,
): string | null {
  const trimmedHandle = handle.trim();

  if (!trimmedHandle) {
    return null;
  }

  const socialMeta =
    inquirySocialContactMeta[method as keyof typeof inquirySocialContactMeta];

  if (socialMeta) {
    if (/^https?:\/\//i.test(trimmedHandle)) {
      try {
        const url = new URL(trimmedHandle);
        const host = url.hostname.toLowerCase();
        const allowedDomains: readonly string[] = socialMeta.domains;

        return allowedDomains.includes(host) ? url.toString() : null;
      } catch {
        return null;
      }
    }

    // The bare branch can still carry a host or a handle marker
    // ("facebook.com/acme", "@acme"), so normalize it before adding the
    // canonical host — otherwise the host would be prefixed twice.
    const editableValue = normalizeInquiryContactHandleEditableValue(
      method,
      trimmedHandle,
    );

    return editableValue
      ? `https://${socialMeta.canonicalHost}/${editableValue}`
      : null;
  }

  if (method === "whatsapp") {
    const phoneDigits = trimmedHandle.replace(/[^0-9+]/g, "");

    return phoneDigits ? `https://wa.me/${phoneDigits}` : null;
  }

  return null;
}

