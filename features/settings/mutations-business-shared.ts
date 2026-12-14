/** Business settings mutation shared input/result types. */
/**
 * Business settings updates: general, quote, email-template, notification, and agent settings.
 *
 * Extracted from `mutations.ts`, which remains the public entry point
 * and re-exports the public surface.
 */
import "server-only";

import type {
  BusinessAgentSettingsInput,
  BusinessEmailTemplateSettingsInput,
  BusinessGeneralSettingsInput,
  BusinessNotificationSettingsInput,
  BusinessQuoteSettingsInput,
} from "@/features/settings/schemas";

export type UpdateBusinessGeneralSettingsInput = {
  businessId: string;
  actorUserId: string;
  values: BusinessGeneralSettingsInput;
};

export type UpdateBusinessQuoteSettingsInput = {
  businessId: string;
  actorUserId: string;
  values: BusinessQuoteSettingsInput;
};

export type UpdateBusinessNotificationSettingsInput = {
  businessId: string;
  actorUserId: string;
  values: BusinessNotificationSettingsInput;
};

export type UpdateBusinessAgentSettingsInput = {
  businessId: string;
  actorUserId: string;
  values: BusinessAgentSettingsInput;
};

export type UpdateBusinessEmailTemplateSettingsInput = {
  businessId: string;
  actorUserId: string;
  values: BusinessEmailTemplateSettingsInput;
  templateKind?: "quote" | "invoice" | "follow-up";
};

export type UpdateBusinessSettingsResult =
  | { ok: true; previousSlug: string; nextSlug: string }
  | { ok: false; reason: "not-found" | "slug-taken" };
