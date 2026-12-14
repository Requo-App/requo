/** Contact-method options and handle input helpers for the public inquiry form. */

import {
  inquiryContactMethods,
  inquiryContactMethodLabels,
  type InquiryContactMethod,
} from "@/features/inquiries/form-config";

export const contactMethodOptions = inquiryContactMethods.map((method) => ({
  label: inquiryContactMethodLabels[method],
  value: method,
}));

export function getContactHandlePlaceholder(method: InquiryContactMethod) {
  switch (method) {
    case "email":
      return "your@email.com";
    case "phone":
      return "+1 234 567 8900";
    case "facebook":
      return "your.page";
    case "instagram":
      return "@yourhandle";
    case "whatsapp":
      return "+1 234 567 8900";
    case "other":
      return "How should we reach you?";
  }
}

export function getContactHandleInputType(method: InquiryContactMethod) {
  switch (method) {
    case "email":
      return "email";
    case "phone":
    case "whatsapp":
      return "tel";
    default:
      return "text";
  }
}

export function getContactHandleInputMode(method: InquiryContactMethod) {
  switch (method) {
    case "email":
      return "email" as const;
    case "phone":
    case "whatsapp":
      return "tel" as const;
    default:
      return "text" as const;
  }
}
