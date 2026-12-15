import { getIdentity } from "@/lib/config/identity";

/**
 * RFC 9116 security.txt body.
 *
 * Both `/.well-known/security.txt` (the canonical location) and the legacy
 * `/.well-known/security-txt` route read this helper so the contact and policy
 * cannot drift apart. Contact and policy come from resolved identity config.
 */
export function getSecurityTxtBody(now = new Date()): string {
  const identity = getIdentity();
  const expires = new Date(now);
  expires.setUTCFullYear(expires.getUTCFullYear() + 1);

  const policyUrl =
    identity.legalUrls.security ?? `${identity.domain}/security#responsible-disclosure`;

  return [
    `Contact: mailto:${identity.securityEmail}`,
    `Expires: ${expires.toISOString()}`,
    "Preferred-Languages: en",
    `Policy: ${policyUrl}`,
    "",
  ].join("\n");
}
