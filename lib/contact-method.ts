/**
 * Contact-method → channel mapping shared by quotes and follow-ups.
 *
 * Was duplicated verbatim in `features/quotes/utils.ts`
 * (`getDefaultSendChannel`) and `features/follow-ups/utils.ts`
 * (`getDefaultFollowUpChannel`). Both wrappers keep their public names
 * and delegate here.
 */

export type ContactChannel =
  | "email"
  | "sms"
  | "whatsapp"
  | "messenger"
  | "instagram"
  | "phone"
  | "other";

export function getDefaultContactChannel(
  contactMethod: string | null | undefined,
): ContactChannel {
  const normalized = contactMethod?.toLowerCase().trim();

  if (normalized === "email") {
    return "email";
  }

  if (normalized === "phone" || normalized === "call") {
    return "phone";
  }

  if (normalized === "sms" || normalized === "text") {
    return "sms";
  }

  if (normalized === "whatsapp") {
    return "whatsapp";
  }

  if (normalized === "messenger" || normalized === "facebook") {
    return "messenger";
  }

  if (normalized === "instagram") {
    return "instagram";
  }

  return "other";
}
