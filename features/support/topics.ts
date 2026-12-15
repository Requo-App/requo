/** Shared between the contact form and the server action (safe to import client-side). */
export const contactSupportTopics = [
  { value: "billing", label: "Billing or subscription" },
  { value: "account", label: "Account or sign-in" },
  { value: "workflow", label: "Inquiry, quote, or invoice workflow" },
  { value: "bug", label: "Something is broken" },
  { value: "other", label: "Something else" },
] as const;

export type ContactSupportTopic = (typeof contactSupportTopics)[number]["value"];

export const contactSupportTopicValues = contactSupportTopics.map(
  (topic) => topic.value,
) as [ContactSupportTopic, ...ContactSupportTopic[]];

export function getContactSupportTopicLabel(value: string) {
  return (
    contactSupportTopics.find((topic) => topic.value === value)?.label ?? value
  );
}
